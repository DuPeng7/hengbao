/*
 * 初筛台 · 本地规则引擎
 * 纯函数实现：简历信息抽取 → 关键词匹配（带证据/否定识别） → 硬门槛 → 加权评分 → 结论分档
 * 不依赖任何外部服务，可在浏览器或 Node 中运行。
 */
(function (global) {
  'use strict';

  var ENGINE_VERSION = '1.3.0';

  var LAYERS = [
    { id: 'must', name: '必备技能', short: '必备', desc: '硬性门槛，同时按权重计入总分' },
    { id: 'core', name: '核心职责', short: '核心', desc: '岗位日常职责与关键能力' },
    { id: 'industry', name: '行业背景', short: '行业', desc: '相关行业、客户与业务场景经历' },
    { id: 'achievement', name: '成果量化', short: '成果', desc: '可验证的业绩结果与量化证据' },
    { id: 'plus', name: '加分项', short: '加分', desc: '非必需但加分的资历、工具与证书' }
  ];
  var LAYER_IDS = LAYERS.map(function (l) { return l.id; });
  var LAYERS_BY_ID = {};
  LAYERS.forEach(function (l) { LAYERS_BY_ID[l.id] = l; });

  var EDU_RANK = { '高中/中专': 1, '大专': 2, '本科': 3, '硕士': 4, '博士': 5 };
  var EDU_OPTIONS = ['', '大专', '本科', '硕士', '博士'];
  var DEFAULT_LAYER_WEIGHTS = { must: 35, core: 25, industry: 15, achievement: 15, plus: 10 };
  var DEFAULT_THRESHOLDS = { pass: 75, review: 60 };
  var EXCLUDE_PENALTY_PER_HIT = 20;
  var EXCLUDE_PENALTY_CAP = 40;
  var MIN_RESUME_LENGTH = 60;

  var CONCLUSION_LABELS = { pass: '通过', review: '复核', reject: '不通过' };
  var DECISION_LABELS = { pending: '未处理', pass: '确认通过', hold: '待定', reject: '确认淘汰' };
  var PROHIBITED_PATTERN = /性别|年龄|婚育|婚否|婚姻|生育|怀孕|籍贯|户籍|民族|身高|颜值|属相|星座/;

  /* 人才画像匹配标签：AI 筛选完成后给每位候选人的标注 */
  var MATCH_TAGS = [
    { id: 'exact', label: '精准匹配', tone: 'exact', desc: '硬门槛全部通过，匹配分 ≥ 90' },
    { id: 'high', label: '高度匹配', tone: 'high', desc: '硬门槛全部通过，匹配分 ≥ 80' },
    { id: 'partial', label: '部分匹配', tone: 'partial', desc: '硬门槛全部通过，匹配分 ≥ 60' },
    { id: 'low', label: '低匹配', tone: 'low', desc: '硬门槛全部通过，匹配分 45–59' },
    { id: 'none', label: '不匹配', tone: 'none', desc: '硬门槛有未通过项，或匹配分 < 45' },
    { id: 'manual', label: '待人工复筛', tone: 'manual', desc: '门槛待核实、命中排除词或存在否定表述，需人工复筛确认' }
  ];
  var MATCH_TAG_LABELS = {};
  MATCH_TAGS.forEach(function (t) { MATCH_TAG_LABELS[t.id] = t.label; });
  var MATCH_BANDS = { exact: 90, high: 80, partial: 60, low: 45 };

  /* 技能标签词典：仅用于给简历打技能标签（展示与检索），不直接决定分数 */
  var SKILL_GROUPS = { sales: '销售', marketing: '市场', operations: '运营', growth: '增长', industry: '行业', tools: '工具与证书' };
  var SKILL_DICT = [
    { tag: '大客户销售', group: 'sales', terms: ['大客户销售', '大客户经理', 'ka销售', 'ka客户', '大客户拓展', '大客户开发', '政企销售', '企业客户销售', 'key account'] },
    { tag: '团队管理', group: 'sales', terms: ['团队管理', '带团队', '带领团队', '销售团队管理', '团队搭建', '管理团队', '团队负责人'] },
    { tag: '招投标', group: 'sales', terms: ['招投标', '投标', '招标', '标书', '集采', '政府采购'] },
    { tag: '解决方案销售', group: 'sales', terms: ['解决方案销售', '顾问式销售', '方案销售', '解决方案', '项目型销售'] },
    { tag: '商务谈判', group: 'sales', terms: ['商务谈判', '合同谈判', '价格谈判', '谈判'] },
    { tag: '客户开发', group: 'sales', terms: ['客户开发', '新客户开发', '客户拓展', '拓客', '新客户拓展', '商机挖掘'] },
    { tag: '渠道管理', group: 'sales', terms: ['渠道管理', '渠道拓展', '渠道运营', '代理商管理', '经销商', '渠道商'] },
    { tag: '客户关系', group: 'sales', terms: ['客户关系维护', '客户关系经营', '客户关系', '客情维护', '客户满意度'] },
    { tag: '销售漏斗', group: 'sales', terms: ['销售漏斗', '商机管理', '销售过程管理', 'pipeline', '销售预测'] },

    { tag: '品牌管理', group: 'marketing', terms: ['品牌管理', '品牌建设', '品牌传播', '品牌策略', '品牌定位', '品牌推广'] },
    { tag: '活动策划', group: 'marketing', terms: ['活动策划', '活动执行', '市场活动', '展会', '峰会', '论坛'] },
    { tag: '数字营销', group: 'marketing', terms: ['数字营销', '信息流', 'sem', 'seo', '广告投放', '程序化广告', '巨量引擎'] },
    { tag: '内容营销', group: 'marketing', terms: ['内容营销', '内容运营', '内容策划', '新媒体', '公众号', '视频号', '文案策划'] },
    { tag: '媒介公关', group: 'marketing', terms: ['媒介公关', '媒体关系', '媒介投放', '公关'] },
    { tag: '市场调研', group: 'marketing', terms: ['市场调研', '市场分析', '竞品分析', '行业研究', '市场洞察'] },
    { tag: '线索获取', group: 'marketing', terms: ['线索获取', '获客', '销售线索', 'mql', '询盘', '线索转化'] },

    { tag: '客户运营', group: 'operations', terms: ['客户运营', '用户运营', '会员运营', '存量运营', '客户经营'] },
    { tag: '流程优化', group: 'operations', terms: ['流程优化', '流程再造', '流程建设', 'sop', '标准化'] },
    { tag: '分层运营', group: 'operations', terms: ['分层运营', '精细化运营', '用户分层', '客户分层', '标签体系'] },
    { tag: '指标体系', group: 'operations', terms: ['指标体系', 'kpi', 'okr', '目标管理', '经营指标'] },
    { tag: '活动运营', group: 'operations', terms: ['活动运营', '营销活动', '用户活动', '促活'] },

    { tag: '用户增长', group: 'growth', terms: ['用户增长', '增长策略', '增长运营', 'growth', '增长体系', '增长模型'] },
    { tag: '转化优化', group: 'growth', terms: ['转化率', '转化优化', '转化提升', '漏斗优化', 'cro'] },
    { tag: 'A/B测试', group: 'growth', terms: ['a/b测试', 'ab测试', '实验设计', '灰度测试', '假设检验'] },
    { tag: '渠道投放', group: 'growth', terms: ['渠道投放', '投放优化', '广告投放', '信息流', 'sem', 'roi'] },
    { tag: '私域运营', group: 'growth', terms: ['私域运营', '私域', '企业微信', '社群运营', 'scrm'] },
    { tag: '生命周期运营', group: 'growth', terms: ['生命周期', 'ltv', '留存率', '复购率', '续费率'] },

    { tag: '通信行业', group: 'industry', terms: ['通信行业', '通信', 'ict', '运营商', '信息通信'] },
    { tag: '物联网', group: 'industry', terms: ['物联网', 'iot', 'esim', '车联网', '连接管理'] },
    { tag: '云服务', group: 'industry', terms: ['云服务', '云计算', '云网', '企业上云', 'iaas', 'paas'] },
    { tag: '企业软件', group: 'industry', terms: ['企业软件', 'saas', 'tob', 'b端', '企业级服务'] },
    { tag: '系统集成', group: 'industry', terms: ['系统集成', '集成商', '智能化工程'] },

    { tag: 'CRM系统', group: 'tools', terms: ['crm', 'salesforce', '纷享销客', '销售易', '红圈crm', '用友crm'] },
    { tag: '数据分析', group: 'tools', terms: ['数据分析', '数据运营', '经营分析', '数据报表', '数据透视', 'excel', 'power bi', 'tableau', 'finebi', '帆软'] },
    { tag: 'SQL', group: 'tools', terms: ['sql'] },
    { tag: 'Python', group: 'tools', terms: ['python'] },
    { tag: '项目管理', group: 'tools', terms: ['项目管理', 'pmp', '项目交付', '交付管理'] },
    { tag: '英语能力', group: 'tools', terms: ['英语', 'cet-6', 'cet6', '雅思', '商务英语', '流利英语'] }
  ];

  var NEG_PATTERN = /(无|没有|没|未|尚未|未曾|从未|缺乏|不具备|不熟悉|不懂|不掌握|未接触|未使用|没用过|未用过|未涉及|不涉及)[^，,。；;：:]{0,4}$/;

  /* ---------------- 基础工具 ---------------- */

  function normalizeText(text) {
    return String(text == null ? '' : text)
      .replace(/\r\n?/g, '\n')
      .replace(/[\u00A0\u3000]/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function round1(n) { return Math.round(n * 10) / 10; }

  function fmtScore(n) { return String(round1(Number(n) || 0)); }

  function hashText(text) {
    var s = normalizeText(text);
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return ('00000000' + h.toString(16)).slice(-8);
  }

  function maskPhone(phone) {
    var p = String(phone || '').replace(/\D/g, '');
    if (!p) return '—';
    if (p.length < 7) return p;
    return p.slice(0, 3) + ' **** ' + p.slice(-4);
  }

  function maskEmail(email) {
    var e = String(email || '').trim();
    if (!e) return '—';
    var at = e.indexOf('@');
    if (at < 0) return e;
    var name = e.slice(0, at), domain = e.slice(at + 1);
    var shown = name.length <= 2 ? name.charAt(0) + '*' : name.slice(0, 2) + '***';
    return shown + '@' + domain;
  }

  function kwLabel(text) {
    var t = String(text || '');
    if (/^re:/i.test(t)) return '正则 ' + t.slice(3);
    return t;
  }

  function compileRegex(pattern) {
    try { return new RegExp(pattern, 'i'); } catch (e) { return null; }
  }

  function normalizeThresholds(t) {
    var pass = Number(t && t.pass);
    var review = Number(t && t.review);
    if (!isFinite(pass) || (t && t.pass === '')) pass = DEFAULT_THRESHOLDS.pass;
    if (!isFinite(review) || (t && t.review === '')) review = DEFAULT_THRESHOLDS.review;
    return {
      pass: Math.max(0, Math.min(100, pass)),
      review: Math.max(0, Math.min(100, review))
    };
  }

  /* ---------------- 文本切句 ---------------- */

  function splitSentences(text) {
    var out = [];
    var re = /[^。！？!?；;\n]+[。！？!?；;]?/g;
    var m;
    while ((m = re.exec(text)) !== null) {
      var raw = m[0].replace(/^[\s\-–—•·*>]+/, '').trim();
      if (raw.length >= 2) out.push({ raw: raw, lower: raw.toLowerCase() });
    }
    return out;
  }

  function truncateEvidence(raw, idx) {
    var MAX = 150;
    if (raw.length <= MAX) return raw;
    var start = Math.max(0, idx - 52);
    var end = Math.min(raw.length, start + MAX);
    if (end - start < MAX) start = Math.max(0, end - MAX);
    return (start > 0 ? '…' : '') + raw.slice(start, end).trim() + (end < raw.length ? '…' : '');
  }

  /* ---------------- 信息抽取 ---------------- */

  function extractName(text, fileName) {
    var m = text.match(/(?:姓\s*名|name)\s*[：:|]\s*([\u4e00-\u9fa5·]{2,6}|[A-Za-z][A-Za-z .]{1,24})/i);
    if (m && m[1].trim()) return m[1].trim().replace(/\s+/g, ' ');
    m = text.match(/(?:我叫|本人姓名|本人)\s*[：:]?\s*([\u4e00-\u9fa5·]{2,4})/);
    if (m) return m[1];
    var lines = text.split('\n').map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 3);
    for (var i = 0; i < lines.length; i++) {
      if (/^[\u4e00-\u9fa5·]{2,4}$/.test(lines[i])) return lines[i];
    }
    if (fileName) {
      var base = String(fileName).replace(/\.[^.]+$/, '')
        .replace(/个人简历|简历|resume|cv|应聘|附件/gi, '')
        .replace(/[（(].*?[）)]/g, '')
        .trim();
      m = base.match(/^([\u4e00-\u9fa5·]{2,4})(?=$|[\s\-_（(·])/);
      if (m) return m[1];
    }
    return '未识别候选人';
  }

  function extractEducation(text) {
    var rules = [
      { label: '博士', rank: 5, re: /博士/ },
      { label: '硕士', rank: 4, re: /硕士|研究生|MBA|EMBA|MPA/i },
      { label: '本科', rank: 3, re: /本科|学士|bachelor/i },
      { label: '大专', rank: 2, re: /大专|专科|高职/ },
      { label: '高中/中专', rank: 1, re: /中专|高中|职高|技校/ }
    ];
    var best = null;
    rules.forEach(function (r) {
      if (r.re.test(text) && (!best || r.rank > best.rank)) best = { label: r.label, rank: r.rank };
    });
    return best;
  }

  function extractYears(text) {
    var best = null;
    var patterns = [
      /(?:工作年限|从业年限|工作经历|工作经验)\s*[：:]\s*(\d{1,2}(?:\.\d)?)\s*年?/g,
      /(?:^|[^\d.])(\d{1,2}(?:\.\d)?)\s*年(?:以上|多)?\s*[^。；;\n]{0,16}?(?:经验|经历)/g,
      /(?:深耕|从业|工作|任职)[^。；;\n\d]{0,12}?(\d{1,2}(?:\.\d)?)\s*年(?:以上)?/g
    ];
    patterns.forEach(function (re) {
      var m;
      while ((m = re.exec(text)) !== null) {
        var v = parseFloat(m[1]);
        if (isFinite(v) && v > 0 && v <= 45 && (best === null || v > best)) best = v;
      }
    });
    return best;
  }

  /* 年龄只作为基础信息展示（不进入任何评分与关键词校验） */
  function extractAge(text) {
    var m = text.match(/(?:年龄|年纪)\s*[：:]?\s*(\d{2})\s*岁?/);
    if (!m) m = text.match(/(?:^|[^\d])(\d{2})\s*岁(?!月)/);
    if (m) {
      var v = parseInt(m[1], 10);
      if (v >= 16 && v <= 70) return v;
    }
    m = text.match(/(19[5-9]\d|20[0-2]\d)\s*年(?:出生|生人|生)/);
    if (m) {
      var age = new Date().getFullYear() - parseInt(m[1], 10);
      if (age >= 16 && age <= 70) return age;
    }
    return null;
  }

  /* 技能标签：从简历正文中抽取技能词典里的标签（否定表述不计），只用于展示与检索 */
  function extractSkills(text) {
    var sentences = splitSentences(normalizeText(text));
    var out = [], seen = {};
    SKILL_DICT.forEach(function (item) {
      for (var i = 0; i < item.terms.length; i++) {
        var res = findMention({ isRegex: false, terms: [item.terms[i]] }, sentences);
        if (res.hit) {
          if (!seen[item.tag]) { seen[item.tag] = true; out.push({ tag: item.tag, group: item.group }); }
          break;
        }
      }
    });
    return out;
  }

  function extractProfile(text, fileName) {
    var phoneMatch = text.match(/(?:\+?86[-\s]?)?(1[3-9]\d)[-\s]?(\d{4})[-\s]?(\d{4})/);
    var emailMatch = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    return {
      name: extractName(text, fileName),
      phone: phoneMatch ? phoneMatch[1] + phoneMatch[2] + phoneMatch[3] : '',
      email: emailMatch ? emailMatch[0] : '',
      education: extractEducation(text),
      years: extractYears(text),
      age: extractAge(text),
      skills: extractSkills(text)
    };
  }

  /* ---------------- 关键词匹配 ---------------- */

  function termsForKeyword(kw) {
    var text = String(kw && kw.text != null ? kw.text : '').trim();
    if (/^re:/i.test(text)) {
      return { isRegex: true, pattern: text.slice(3), terms: [text.toLowerCase()], raw: text };
    }
    var terms = [text.toLowerCase()];
    var syns = Array.isArray(kw.synonyms) ? kw.synonyms : [];
    syns.forEach(function (s) {
      s = String(s || '').trim().toLowerCase();
      if (s && terms.indexOf(s) === -1) terms.push(s);
    });
    return { isRegex: false, terms: terms, raw: text };
  }

  function isNegatedBefore(prefix) {
    var p = prefix.slice(-10);
    if (/(有无|有没有)$/.test(p)) return false;
    return NEG_PATTERN.test(p);
  }

  function findMention(spec, sentences) {
    if (spec.isRegex) {
      var re = compileRegex(spec.pattern);
      if (!re) return { hit: false, invalid: true };
      for (var i = 0; i < sentences.length; i++) {
        var s = sentences[i];
        var m = re.exec(s.raw);
        if (m) return { hit: true, term: m[0], evidence: truncateEvidence(s.raw, m.index) };
      }
      return { hit: false };
    }
    var negated = null;
    for (var t = 0; t < spec.terms.length; t++) {
      var term = spec.terms[t];
      for (var j = 0; j < sentences.length; j++) {
        var sent = sentences[j];
        var low = sent.lower;
        var from = 0, idx;
        while ((idx = low.indexOf(term, from)) !== -1) {
          var prefix = low.slice(Math.max(0, idx - 10), idx);
          if (isNegatedBefore(prefix)) {
            if (!negated) negated = { term: term, evidence: truncateEvidence(sent.raw, idx) };
          } else {
            return { hit: true, term: term, evidence: truncateEvidence(sent.raw, idx) };
          }
          from = idx + Math.max(1, term.length);
        }
      }
    }
    if (negated) return { hit: false, negated: true, negatedTerm: negated.term, negatedEvidence: negated.evidence };
    return { hit: false };
  }

  /* ---------------- 分层计分 ---------------- */

  function scoreLayers(job, sentences) {
    var out = [];
    LAYER_IDS.forEach(function (id) {
      var def = LAYERS_BY_ID[id];
      var kws = Array.isArray(job.keywords && job.keywords[id]) ? job.keywords[id] : [];
      var weight = Number(job.layerWeights && job.layerWeights[id]);
      if (job.layerWeights && job.layerWeights[id] !== '' && isFinite(weight) && weight >= 0) {
        /* keep */
      } else {
        weight = DEFAULT_LAYER_WEIGHTS[id];
      }
      var totalW = 0, matchedW = 0;
      var hits = [], missed = [], negated = [];
      kws.forEach(function (rawKw) {
        if (!rawKw) return;
        var text = String(rawKw.text == null ? '' : rawKw.text).trim();
        if (!text) return;
        var kwWeight = Math.round(Number(rawKw.weight));
        if (!isFinite(kwWeight) || kwWeight < 1) kwWeight = 3;
        if (kwWeight > 5) kwWeight = 5;
        var spec = termsForKeyword(rawKw);
        totalW += kwWeight;
        var res = findMention(spec, sentences);
        if (res.hit) {
          matchedW += kwWeight;
          hits.push({
            text: text, weight: kwWeight, matchedTerm: res.term,
            evidence: res.evidence, isRegex: !!spec.isRegex
          });
        } else {
          missed.push({ text: text, weight: kwWeight });
          if (res.negated) {
            negated.push({ text: text, term: res.negatedTerm, evidence: res.negatedEvidence });
          }
        }
      });
      var pct = totalW > 0 ? (matchedW / totalW) * 100 : 0;
      out.push({
        id: id, name: def.name, desc: def.desc,
        weight: weight, count: hits.length + missed.length,
        hitCount: hits.length, totalWeight: totalW, matchedWeight: matchedW,
        score: round1(pct), hits: hits, missed: missed, negated: negated,
        normWeight: 0, contribution: 0
      });
    });
    return out;
  }

  /* ---------------- 硬门槛 ---------------- */

  function evaluateGates(job, extracted, layers) {
    var gates = [];
    var cfg = job.gates || {};
    var eduReq = cfg.education;
    if (eduReq && EDU_RANK[eduReq]) {
      if (!extracted.education) {
        gates.push({
          key: 'education', label: '学历', status: 'unknown',
          detail: '要求 ' + eduReq + ' 及以上；简历未识别到学历信息'
        });
      } else {
        var okEdu = extracted.education.rank >= EDU_RANK[eduReq];
        gates.push({
          key: 'education', label: '学历', status: okEdu ? 'pass' : 'fail',
          detail: '要求 ' + eduReq + ' 及以上；识别为 ' + extracted.education.label + (okEdu ? '（满足）' : '（未达要求）')
        });
      }
    }
    var minYears = Number(cfg.minYears) || 0;
    if (minYears > 0) {
      if (extracted.years === null || extracted.years === undefined) {
        gates.push({
          key: 'years', label: '工作年限', status: 'unknown',
          detail: '要求 ' + minYears + ' 年及以上；简历未明确写明年限（仅列起止时间时不做推算）'
        });
      } else {
        var okY = extracted.years >= minYears;
        gates.push({
          key: 'years', label: '工作年限', status: okY ? 'pass' : 'fail',
          detail: '要求 ≥ ' + minYears + ' 年；识别为 ' + extracted.years + ' 年' + (okY ? '（满足）' : '（未达要求）')
        });
      }
    }
    var mustLayer = layers.filter(function (l) { return l.id === 'must'; })[0];
    if (mustLayer && mustLayer.count > 0) {
      var required = Number(cfg.mustMin) > 0
        ? Math.min(mustLayer.count, Math.floor(Number(cfg.mustMin)))
        : mustLayer.count;
      var okMust = mustLayer.hitCount >= required;
      gates.push({
        key: 'must', label: '必备技能', status: okMust ? 'pass' : 'fail',
        detail: '关键词命中 ' + mustLayer.hitCount + '/' + mustLayer.count + ' 项，要求至少 ' + required + ' 项' + (okMust ? '（满足）' : '（未达要求）')
      });
    }
    return gates;
  }

  /* ---------------- 主流程 ---------------- */

  function analyzeResume(rawText, job, options) {
    options = options || {};
    var text = normalizeText(rawText);
    var sentences = splitSentences(text);
    var extracted = extractProfile(text, options.fileName);
    if (options.corrections) extracted = applyExtractedCorrections(extracted, options.corrections);
    var layers = scoreLayers(job || {}, sentences);
    var gates = evaluateGates(job || {}, extracted, layers);

    /* 层权重归一化：只在有定义关键词的层之间分配权重 */
    var activeWeightSum = 0;
    layers.forEach(function (l) { if (l.totalWeight > 0) activeWeightSum += Math.max(0, l.weight); });
    var weightedSum = 0;
    layers.forEach(function (l) {
      if (l.totalWeight > 0 && activeWeightSum > 0) {
        var share = Math.max(0, l.weight) / activeWeightSum;
        l.normWeight = round1(share * 100);
        l.contribution = round1(l.score * share);
        weightedSum += l.score * share;
      }
    });
    var baseScore = round1(weightedSum);

    /* 排除词：只扣分并将结论降级为复核，不直接淘汰 */
    var excludeList = Array.isArray(job && job.exclude) ? job.exclude : [];
    var exclusionHits = [];
    excludeList.forEach(function (item) {
      var raw = typeof item === 'string' ? item : (item && item.text) || '';
      var t = String(raw).trim();
      if (!t) return;
      var spec = /^re:/i.test(t)
        ? { isRegex: true, pattern: t.slice(3), terms: [t] }
        : { isRegex: false, terms: [t.toLowerCase()], raw: t };
      var res = findMention(spec, sentences);
      if (res.hit) exclusionHits.push({ text: t, matchedTerm: res.term, evidence: res.evidence });
    });
    var penalty = Math.min(EXCLUDE_PENALTY_CAP, exclusionHits.length * EXCLUDE_PENALTY_PER_HIT);
    var score = Math.max(0, round1(baseScore - penalty));

    var thresholds = normalizeThresholds(job && job.thresholds);
    var failed = gates.filter(function (g) { return g.status === 'fail'; });
    var unknown = gates.filter(function (g) { return g.status === 'unknown'; });

    var conclusion, reasons = [];
    if (failed.length) {
      conclusion = 'reject';
      reasons.push('硬门槛未通过：' + failed.map(function (g) { return g.label; }).join('、'));
    } else if (score < thresholds.review) {
      conclusion = 'reject';
      reasons.push('匹配分 ' + fmtScore(score) + ' 低于复核线 ' + thresholds.review);
      if (unknown.length) reasons.push(unknown.map(function (g) { return g.label; }).join('、') + '待核实');
    } else {
      var capped = false;
      if (unknown.length) {
        capped = true;
        reasons.push('硬门槛待核实：' + unknown.map(function (g) { return g.label; }).join('、'));
      }
      if (exclusionHits.length) {
        capped = true;
        reasons.push('命中排除词「' + exclusionHits.map(function (e) { return e.text; }).join('」「') + '」，需人工复核');
      }
      if (score >= thresholds.pass && !capped) {
        conclusion = 'pass';
        reasons.unshift('硬门槛通过，匹配分 ' + fmtScore(score) + ' ≥ 通过线 ' + thresholds.pass);
      } else if (score >= thresholds.pass && capped) {
        conclusion = 'review';
      } else {
        conclusion = 'review';
        if (!unknown.length && !exclusionHits.length) {
          reasons.unshift('匹配分 ' + fmtScore(score) + ' 介于复核线 ' + thresholds.review + ' 与通过线 ' + thresholds.pass + ' 之间');
        }
      }
    }

    var hitCount = 0, keywordCount = 0, negated = [];
    layers.forEach(function (l) {
      hitCount += l.hitCount;
      keywordCount += l.count;
      l.negated.forEach(function (n) {
        negated.push({ layer: l.name, text: n.text, term: n.term, evidence: n.evidence });
      });
    });

    return {
      engineVersion: ENGINE_VERSION,
      analyzedAt: new Date().toISOString(),
      score: score,
      baseScore: baseScore,
      penalty: penalty,
      conclusion: conclusion,
      reason: reasons.join('；'),
      thresholds: thresholds,
      gates: gates,
      gateStats: {
        total: gates.length,
        failed: failed.length,
        unknown: unknown.length,
        passed: gates.length - failed.length - unknown.length
      },
      layers: layers,
      exclusionHits: exclusionHits,
      negated: negated,
      extracted: extracted,
      hitCount: hitCount,
      keywordCount: keywordCount,
      layerWeightTotal: activeWeightSum
    };
  }

  /* ---------------- 人工校正：对自动抽取的字段做覆盖 ---------------- */

  function applyExtractedCorrections(ex, co) {
    if (!ex || !co || typeof co !== 'object') return ex;
    function has(k) { return Object.prototype.hasOwnProperty.call(co, k); }
    if (has('name') && String(co.name || '').trim()) ex.name = String(co.name).trim();
    if (has('phone')) ex.phone = String(co.phone || '').replace(/[^\d+]/g, '');
    if (has('email')) ex.email = String(co.email || '').trim();
    if (has('age')) {
      var ag = co.age;
      ex.age = (ag === '' || ag == null) ? null : (isFinite(Number(ag)) ? Math.round(Number(ag)) : null);
    }
    if (has('years')) {
      var yr = co.years;
      ex.years = (yr === '' || yr == null) ? null : (isFinite(Number(yr)) ? round1(Number(yr)) : null);
    }
    if (has('education')) {
      var ed = co.education;
      if (!ed || typeof ed !== 'string') ex.education = null;
      else if (EDU_RANK[ed]) ex.education = { label: ed, rank: EDU_RANK[ed] };
      else {
        var m = extractEducation(ed);
        ex.education = m ? { label: m.label, rank: m.rank } : null;
      }
    }
    if (has('skills') && Array.isArray(co.skills)) {
      ex.skills = co.skills.map(function (s) {
        if (typeof s === 'string') {
          var t = s.trim(); if (!t) return null;
          var def = SKILL_DICT.filter(function (d) { return d.tag === t; })[0];
          return { tag: t, group: def ? def.group : 'custom' };
        }
        if (s && s.tag) {
          var t2 = String(s.tag).trim(); if (!t2) return null;
          var d2 = SKILL_DICT.filter(function (d) { return d.tag === t2; })[0];
          return { tag: t2, group: s.group || (d2 ? d2.group : 'custom') };
        }
        return null;
      }).filter(Boolean);
    }
    return ex;
  }

  /* ---------------- 匹配理由与不匹配项（供 HR 复核） ---------------- */

  function explainMatch(analysis, job) {
    var a = analysis || {};
    var reasons = [], mismatches = [], seen = {};
    function addR(text) { if (text && !seen[text]) { seen[text] = true; reasons.push(text); } }
    (a.gates || []).forEach(function (g) {
      if (g.status === 'pass') addR('硬门槛·' + g.label + '：' + g.detail);
      else if (g.status === 'fail') mismatches.push({ type: 'gate', text: '硬门槛未通过·' + g.label + '：' + g.detail });
      else mismatches.push({ type: 'unknown', text: '硬门槛待核实·' + g.label + '：' + g.detail });
    });
    if (a.gateStats && a.gateStats.passed) addR('硬门槛通过 ' + a.gateStats.passed + '/' + a.gateStats.total + ' 项');
    (a.layers || []).forEach(function (l) {
      if (!l.count) return;
      var shown = 0;
      (l.hits || []).slice().sort(function (x, y) { return (Number(y.weight) || 0) - (Number(x.weight) || 0); }).forEach(function (h) {
        if (shown >= 2) return;
        shown++;
        var rawEv = String(h.evidence || '').replace(/\s+/g, ' ').trim();
        var ev = rawEv.slice(0, 46);
        addR(l.name + '命中「' + kwLabel(h.text) + '」' + (ev ? '：' + ev + (rawEv.length > 46 ? '…' : '') : ''));
      });
      if (l.missed && l.missed.length) {
        var names = l.missed.map(function (m) { return kwLabel(m.text); });
        mismatches.push({ type: 'keyword', text: l.name + '未覆盖 ' + names.length + ' 项：' + names.slice(0, 6).join('、') + (names.length > 6 ? ' 等' : '') });
      }
      (l.negated || []).forEach(function (n) {
        mismatches.push({ type: 'negated', text: l.name + '否定表述「' + kwLabel(n.text) + '」未计入命中：' + String(n.evidence || '').replace(/\s+/g, ' ').slice(0, 40) });
      });
    });
    (a.exclusionHits || []).forEach(function (h) {
      mismatches.push({ type: 'exclude', text: '命中排除词「' + h.text + '」：' + String(h.evidence || '').replace(/\s+/g, ' ').slice(0, 40) + '（每条扣 ' + EXCLUDE_PENALTY_PER_HIT + ' 分并降为复核）' });
    });
    if (a.penalty > 0) mismatches.push({ type: 'penalty', text: '排除词累计扣 ' + a.penalty + ' 分（基础分 ' + fmtScore(a.baseScore) + ' → 匹配分 ' + fmtScore(a.score) + '）' });
    if (!reasons.length) reasons.push('暂无命中证据（匹配分 ' + fmtScore(a.score) + '，结论：' + (CONCLUSION_LABELS[a.conclusion] || '—') + '）');
    if (!mismatches.length) mismatches.push({ type: 'none', text: '未发现明显不匹配项：硬门槛通过、关键词无明显缺口、未命中排除词或否定表述' });
    return { reasons: reasons, mismatches: mismatches, conclusion: a.conclusion, reason: a.reason, score: a.score };
  }

  /* ---------------- AI 辅助：根据需求 / 岗位职责生成人才画像建议 ---------------- */

  function cloneJson(o) { return JSON.parse(JSON.stringify(o)); }

  function suggestProfile(text, templates) {
    var raw = normalizeText(text || '');
    var lower = raw.toLowerCase();
    var tpls = Array.isArray(templates) ? templates : [];
    if (!tpls.length) return null;
    function termHit(term) {
      term = String(term || '').trim().toLowerCase();
      if (!term || term.length < 2) return false;
      return lower.indexOf(term) !== -1;
    }
    function kwHit(k) {
      if (!k) return false;
      var t = String(k.text || '').trim();
      if (t && !/^re:/i.test(t) && termHit(t)) return true;
      return Array.isArray(k.synonyms) && k.synonyms.some(termHit);
    }
    var scored = tpls.map(function (t) {
      var sc = 0, hitKw = 0, total = 0;
      LAYER_IDS.forEach(function (id) {
        ((t.job && t.job.keywords && t.job.keywords[id]) || []).forEach(function (k) {
          if (!k || !String(k.text || '').trim()) return;
          total++;
          if (kwHit(k)) { sc++; hitKw++; }
        });
      });
      [t.name, t.tag, t.tagline].forEach(function (s) { if (s && termHit(s)) sc += 3; });
      return { tpl: t, score: sc, hitKw: hitKw, total: total };
    });
    scored.sort(function (a, b) { return b.score - a.score || b.hitKw - a.hitKw; });
    var best = scored[0], tpl = best.tpl;

    var edu = '';
    var eduMatch = raw.match(/(博士|硕士|研究生|本科|大专|专科)(?:学历)?(?:及以上|以上|或以上)/);
    if (!eduMatch) eduMatch = raw.match(/(?:学历|统招|全日制)[^。；;\n]{0,8}?(博士|硕士|研究生|本科|大专|专科)/);
    if (eduMatch) {
      var lab = ({ '研究生': '硕士', '专科': '大专' })[eduMatch[1]] || eduMatch[1];
      if (EDU_RANK[lab]) edu = lab;
    }
    if (!edu) edu = (tpl.job.gates && tpl.job.gates.education) || '';

    var minYears = 0;
    var ym = raw.match(/(\d{1,2})\s*年(?:及)?以上[^。；;\n]{0,14}(?:工作|从业|销售|市场|运营|增长|相关|经验|经历)/) ||
      raw.match(/(?:工作年限|工作经验|从业年限)[^0-9]{0,4}(\d{1,2})\s*年/);
    if (!ym) ym = raw.match(/经验[^。；;\n]{0,10}?(\d{1,2})\s*年(?:及)?以上/);
    if (ym) minYears = parseInt(ym[1], 10);
    if (!minYears) minYears = Number(tpl.job.gates && tpl.job.gates.minYears) || 0;
    if (minYears > 45) minYears = 45;

    var keywords = {};
    LAYER_IDS.forEach(function (id) {
      keywords[id] = [];
      ((tpl.job.keywords && tpl.job.keywords[id]) || []).forEach(function (k) {
        if (!k || !String(k.text || '').trim()) return;
        if (kwHit(k)) keywords[id].push({ text: String(k.text), synonyms: (k.synonyms || []).slice(), weight: Number(k.weight) || 3 });
      });
    });
    var existing = {};
    LAYER_IDS.forEach(function (id) { keywords[id].forEach(function (k) { existing[String(k.text).toLowerCase()] = true; }); });
    SKILL_DICT.forEach(function (item) {
      if (existing[item.tag.toLowerCase()]) return;
      if (!item.terms.some(termHit)) return;
      var layer = item.group === 'industry' ? 'industry' : (item.group === 'tools' ? 'plus' : 'core');
      keywords[layer].push({ text: item.tag, synonyms: item.terms.slice(0, 5), weight: 3 });
      existing[item.tag.toLowerCase()] = true;
    });
    LAYER_IDS.forEach(function (id) {
      if (!keywords[id].length) {
        keywords[id] = ((tpl.job.keywords && tpl.job.keywords[id]) || []).filter(function (k) { return k && String(k.text || '').trim(); }).slice(0, 2).map(function (k) {
          return { text: String(k.text), synonyms: (k.synonyms || []).slice(), weight: Number(k.weight) || 3 };
        });
      }
      keywords[id] = keywords[id].slice(0, 6);
    });

    var mustN = keywords.must.length;
    var mustMin = mustN > 2 ? 2 : Math.max(0, mustN - 1);
    if (mustN && tpl.job.gates && Number(tpl.job.gates.mustMin) > 0) {
      mustMin = Math.min(mustN, Math.max(1, Number(tpl.job.gates.mustMin)));
    }
    var weights = cloneJson(tpl.job.layerWeights || DEFAULT_LAYER_WEIGHTS);
    var rationale = '依据需求文本匹配到「' + tpl.name + '」模板（命中模板关键词 ' + best.hitKw + '/' + best.total + ' 个）' +
      (edu ? '；识别学历要求：' + edu + '及以上' : '') +
      (minYears ? '；识别年限要求：≥ ' + minYears + ' 年' : '') +
      '；并从职责描述补充了技能词典中出现的标签，五层均已补齐基础关键词。';
    return {
      templateId: tpl.id, templateName: tpl.name, templateTag: tpl.tag || '',
      rationale: rationale,
      gates: { education: edu, minYears: minYears, mustMin: mustMin },
      layerWeights: weights, keywords: keywords,
      exclude: (tpl.job.exclude || []).slice(),
      note: '由本地规则引擎根据需求文本与模板库生成建议，不是大模型生成；应用到画像草稿后请逐项核对再保存。'
    };
  }

  /* ---------------- AI 协助：生成结构化面试评价表 ---------------- */

  function buildInterviewForm(job, candidate, opts) {
    opts = opts || {};
    var j = job || {};
    var seq = 0;
    function mk(text, hint) { return { id: 'if-item-' + (++seq), text: text, hint: hint || '', score: null, note: '' }; }
    var kw = j.keywords || {};
    function kwOf(id) { return (kw[id] || []).filter(function (k) { return k && String(k.text || '').trim(); }); }
    var edu = j.gates && j.gates.education;
    var minY = Number(j.gates && j.gates.minYears) || 0;
    var lw = j.layerWeights || DEFAULT_LAYER_WEIGHTS;
    var sumLw = 0;
    LAYER_IDS.forEach(function (id) { var w = Number(lw[id]); if (isFinite(w) && w > 0) sumLw += w; });
    if (!sumLw) sumLw = 100;

    var gateItems = [
      mk('学历与教育背景核验：要求' + (edu ? '「' + edu + '及以上」' : '不限') + '，请核对学历证书 / 学信网信息', '对照简历教育经历与证书原件，记录核实结果')
    ];
    if (minY > 0) gateItems.push(mk('工作年限核验：要求 ≥ ' + minY + ' 年相关经验，请说明起止时间与岗位', '口径：全职相关经验，不含实习；核对入职与离职时间'));
    gateItems.push(mk('硬门槛整体核验：必备技能至少命中 ' + ((Number(j.gates && j.gates.mustMin) || 0) > 0 ? Math.min(Number(j.gates.mustMin), kwOf('must').length) : kwOf('must').length) + ' 项', '请逐项对照简历原文与作品 / 证明人信息'));

    var sections = [{ id: 'gate', title: '一、硬门槛核验', weight: 10, items: gateItems }];
    var layerInfo = [
      ['must', '二、必备技能验证', '必备技能', '验证必备技能「', '」：请候选人给出最近 1–2 年的具体做法与结果', '参考画像权重与同义词，追问实际做法与本人贡献'],
      ['core', '三、核心职责与能力', '核心职责', '考察核心能力「', '」：请候选人举例说明实际工作场景与处理方式', '要求 STAR 结构：情境、任务、行动、结果'],
      ['industry', '四、行业与客户背景', '行业背景', '核实行业 / 客户背景「', '」：请说明熟悉的客户类型、项目或业务场景', '关注是否真正做过，而非仅了解概念'],
      ['achievement', '五、业绩成果与量化证据', '成果量化', '核实成果证据「', '」：请给出可验证的数字、周期与本人贡献', '区分团队成果与个人贡献，必要时追问数据口径'],
      ['plus', '六、加分项', '加分项', '了解加分项「', '」：记录掌握程度与可迁移性', '作为参考，不计入硬门槛']
    ];
    layerInfo.forEach(function (info) {
      var id = info[0], list = kwOf(id), items = [];
      if (list.length) {
        list.slice(0, 5).forEach(function (k) {
          var syn = (k.synonyms || []).filter(Boolean).slice(0, 4).join('、');
          items.push(mk(info[3] + String(k.text).replace(/^re:/i, '正则 ') + info[4], info[5] + (syn ? '；同义词：' + syn : '') + '；画像权重 ' + (Number(k.weight) || 3)));
        });
      } else {
        items.push(mk('请结合岗位职责说明与该岗位相关的经验与能力', info[5]));
      }
      var w = round1((Math.max(0, Number(lw[id]) || 0) / sumLw) * 90);
      sections.push({ id: id, title: info[1], weight: w, items: items });
    });

    var fitItems = [
      mk('沟通表达与逻辑性：表达是否清晰、有条理，能抓住重点', '1 分=表达混乱；3 分=基本清楚；5 分=结构清晰、有说服力'),
      mk('求职动机、稳定性与到岗时间：看机会原因、职业规划、可到岗时间', '记录真实动机与风险点，不作主观评判'),
      mk('团队协作与跨部门沟通：举例说明与产品 / 交付 / 其他团队协作的经历', '关注冲突处理与推动结果')
    ];
    if (/(经理|总监|主管|负责人|团队管理|带团队)/.test(String(j.name || '') + ' ' + kwOf('must').map(function (k) { return k.text; }).join(' '))) {
      fitItems.push(mk('团队管理与辅导：带团队规模、目标拆解、下属培养与绩效管理', '请给出团队人数、管理周期与代表性管理动作'));
    }
    sections.push({ id: 'fit', title: '七、综合素质与求职动机（参考项，不计分）', weight: 0, items: fitItems });
    var focus = String(opts.focus || '').trim();
    if (focus) {
      sections.push({ id: 'focus', title: '八、补充考察重点（不计分）', weight: 0, items: [mk('重点核实：' + focus, '来自本次面试安排或 HR 补充说明')] });
    }

    return {
      id: 'form-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
      jobId: j.id || '', jobName: j.name || '未命名岗位',
      candidateId: candidate ? candidate.id : '', candidateName: candidate ? (candidate.name || '未命名候选人') : '',
      round: opts.round || '初试', focus: focus,
      title: (j.name || '岗位') + ' · 结构化面试评价表',
      status: 'draft', createdAt: new Date().toISOString(), updatedAt: '',
      hrReviewedAt: '', pushedAt: '', reviewNote: '', totalScore: null, avgScore: null,
      sections: sections,
      note: '由岗位画像（门槛 + 五层关键词）自动生成初稿，HR 可在页面中修改考察项、权重与复核意见，再标记复核并推送部门。'
    };
  }

  /* ---------------- AI 面试分析：根据面试纪要做初步分析 ---------------- */

  function analyzeInterviewNotes(text, job) {
    var raw = normalizeText(text || '');
    var sentences = splitSentences(raw);
    var lower = raw.toLowerCase();
    var posRe = /(表现(很|较|非常)?好|扎实|熟悉|精通|擅长|优势|亮点|清晰|有条理|深入|丰富|成功|达成|超额|认可|推荐|通过|不错|稳定|主动|积极|匹配|合适|满意)/;
    var negRe = /(不足|欠缺|缺乏|薄弱|偏弱|担心|风险|犹豫|模糊|不清楚|较少|有限|一般|不符|疑问|待观察|不稳定|频繁|离职|跳槽|观望|没接触|不了解|不会|压力大|沟通不畅|短板|问题|欠缺|弱项)/;
    var strengths = [], concerns = [];
    var clauses = [];
    sentences.forEach(function (s) {
      String(s.raw).split(/[，,；;]/).forEach(function (part) {
        var t = part.replace(/^[\s\-–—•·*\d.、]+/, '').trim();
        if (t.length >= 4) clauses.push(t);
      });
    });
    clauses.forEach(function (t) {
      var pos = posRe.test(t), neg = negRe.test(t);
      if (pos && !neg) { if (strengths.length < 6 && strengths.indexOf(t) === -1) strengths.push(t); }
      else if (neg) { if (concerns.length < 6 && concerns.indexOf(t) === -1) concerns.push(t); }
    });

    var matched = [], missingMust = [], totalKws = 0;
    LAYER_IDS.forEach(function (id) {
      ((job && job.keywords && job.keywords[id]) || []).forEach(function (k) {
        var t = String(k && k.text != null ? k.text : '').trim();
        if (!t) return;
        totalKws++;
        var hit = false;
        if (/^re:/i.test(t)) {
          var re = compileRegex(t.slice(3));
          hit = !!(re && re.test(raw));
        } else {
          var terms = [t.toLowerCase()].concat((k.synonyms || []).map(function (x) { return String(x).toLowerCase(); }));
          hit = terms.some(function (x) { return x && lower.indexOf(x) !== -1; });
        }
        if (hit) matched.push({ layer: LAYERS_BY_ID[id].name, text: kwLabel(t) });
        else if (id === 'must') missingMust.push(kwLabel(t));
      });
    });

    var followUps = [];
    missingMust.slice(0, 3).forEach(function (t) {
      followUps.push('追问必备项「' + t + '」：请给出具体项目、本人角色与可验证结果');
    });
    concerns.slice(0, 2).forEach(function (t) {
      followUps.push('核实疑点：' + t.slice(0, 42) + (t.length > 42 ? '…' : '') + '；请追问事实、细节与反例');
    });
    if (followUps.length < 3) {
      strengths.slice(0, 1).forEach(function (t) {
        followUps.push('深挖亮点：' + t.slice(0, 42) + (t.length > 42 ? '…' : '') + '；请候选人给出量化数据与复盘');
      });
    }
    if (followUps.length < 3) followUps.push('请候选人补充说明最有代表性的一个项目：目标、动作、结果与本人贡献');
    if (followUps.length < 4) followUps.push('确认求职动机、看机会原因、当前薪资与可到岗时间');

    var rec = 'hold', recLabel = '待定 · 建议补充核实';
    if (concerns.length >= 3 || (missingMust.length >= 2 && strengths.length <= 1)) { rec = 'no'; recLabel = '不建议推进 · 请 HR 复核'; }
    else if (strengths.length >= 2 && missingMust.length <= 1 && concerns.length <= 2) { rec = 'advance'; recLabel = '建议推进'; }
    if (!raw) { rec = 'hold'; recLabel = '纪要内容过短，无法判断'; }

    var summary = raw
      ? '纪要共 ' + sentences.length + ' 句：识别正向表述 ' + strengths.length + ' 条、疑点 / 风险 ' + concerns.length + ' 条；对照岗位画像命中关键词 ' + matched.length + '/' + totalKws + ' 个' +
        (missingMust.length ? '，必备项未提及 ' + missingMust.length + ' 个（' + missingMust.slice(0, 4).join('、') + '）' : '，必备项均被提及') +
        '。初步判断：' + recLabel + '。'
      : '未提供纪要内容。';

    return {
      at: new Date().toISOString(), summary: summary,
      strengths: strengths, concerns: concerns,
      matched: matched, missingMust: missingMust,
      followUps: followUps.slice(0, 5),
      recommendation: rec, recommendationLabel: recLabel,
      sentenceCount: sentences.length, keywordHitCount: matched.length, keywordTotal: totalKws,
      disclaimer: '由本地规则引擎按关键词与表述线索做初步整理，不是大模型判断，不替代面试官与 HR 复核。'
    };
  }

  /* ---------------- 岗位画像校验 ---------------- */

  function validateJob(job) {
    var errors = [], warnings = [];
    if (!job || !String(job.name || '').trim()) errors.push('岗位名称不能为空');
    var th = normalizeThresholds(job && job.thresholds);
    if (!(th.pass > th.review)) errors.push('通过线必须高于复核线');
    if (th.pass > 100 || th.review < 0) errors.push('分数线需在 0–100 之间');

    var totalW = 0, activeLayers = 0, mustCount = 0;
    var prohibited = [];

    LAYER_IDS.forEach(function (id) {
      var name = LAYERS_BY_ID[id].name;
      var rawW = job && job.layerWeights ? job.layerWeights[id] : undefined;
      var w = Number(rawW);
      if (rawW === '' || rawW === null || rawW === undefined || !isFinite(w) || w < 0) {
        errors.push(name + ' 权重必须为不小于 0 的数字');
      } else {
        totalW += w;
      }
      var kws = (job && job.keywords && job.keywords[id]) || [];
      var seen = {};
      var layerHas = false;
      kws.forEach(function (k) {
        var t = String(k && k.text != null ? k.text : '').trim();
        if (!t) {
          if (k) warnings.push(name + ' 层存在空关键词，计分时会被忽略');
          return;
        }
        layerHas = true;
        if (id === 'must') mustCount++;
        var key = t.toLowerCase();
        if (seen[key]) warnings.push(name + ' 层关键词「' + t + '」重复');
        seen[key] = true;
        if (PROHIBITED_PATTERN.test(t)) prohibited.push('「' + t + '」');
        if (/^re:/i.test(t) && !compileRegex(t.slice(3))) errors.push(name + ' 层正则表达式无效：' + t);
      });
      if (layerHas) activeLayers++;
    });

    if (activeLayers === 0) errors.push('至少配置一个关键词');
    if (totalW <= 0) errors.push('评分权重合计必须大于 0');
    else if (Math.abs(totalW - 100) > 0.001) warnings.push('评分权重合计为 ' + totalW + '%，计分时将按比例归一');

    var minHits = Number(job && job.gates && job.gates.mustMin) || 0;
    if (!isFinite(minHits) || minHits < 0 || Math.floor(minHits) !== minHits) {
      errors.push('必备技能最低命中数必须为不小于 0 的整数');
    } else if (mustCount > 0 && minHits > mustCount) {
      errors.push('必备技能最低命中数不能超过必备技能总数（' + mustCount + ' 项）');
    } else if (mustCount > 0 && minHits > 0 && minHits < mustCount) {
      warnings.push('必备技能设为至少命中 ' + minHits + '/' + mustCount + ' 项，未命中的必备词仍会拉低该层得分');
    }
    if (mustCount === 0) warnings.push('未配置必备技能关键词，必备技能硬门槛不生效');

    var minYears = Number(job && job.gates && job.gates.minYears) || 0;
    if (!isFinite(minYears) || minYears < 0 || minYears > 45) errors.push('最低工作年限需在 0–45 之间');

    (job && job.exclude ? job.exclude : []).forEach(function (item) {
      var t = String(typeof item === 'string' ? item : (item && item.text) || '').trim();
      if (!t) return;
      if (/^re:/i.test(t) && !compileRegex(t.slice(3))) errors.push('排除词正则表达式无效：' + t);
      if (PROHIBITED_PATTERN.test(t)) prohibited.push('「' + t + '」');
    });

    if (prohibited.length) {
      errors.push('发现禁用维度词：' + prohibited.join('、') + '。不得以性别、年龄、婚育、籍贯等作为筛选条件，请删除后再保存');
    }

    return { errors: errors, warnings: warnings, weightTotal: totalW, prohibited: prohibited };
  }

  /* ---------------- 人才画像匹配标签与逐条盘点 ---------------- */

  /* 按匹配分与门槛结果给出标注：exact / high / partial / low / none / manual */
  function matchTag(analysis) {
    if (!analysis) return 'manual';
    var gs = analysis.gateStats || {};
    if (gs.failed > 0) return 'none';
    var score = Number(analysis.score) || 0;
    if (score < MATCH_BANDS.low) return 'none';
    if ((gs.unknown > 0) || (analysis.exclusionHits && analysis.exclusionHits.length) || (analysis.negated && analysis.negated.length)) return 'manual';
    if (score >= MATCH_BANDS.exact) return 'exact';
    if (score >= MATCH_BANDS.high) return 'high';
    if (score >= MATCH_BANDS.partial) return 'partial';
    return 'low';
  }

  /* 逐条盘点：把人才画像标准拆成可核对的条目，逐项给出 ok / warn / fail / neutral */
  function buildChecklist(analysis, job) {
    var a = analysis || {};
    var out = [];
    (a.gates || []).forEach(function (g) {
      out.push({
        key: g.key, label: g.label,
        status: g.status === 'pass' ? 'ok' : g.status === 'fail' ? 'fail' : 'warn',
        detail: g.detail
      });
    });
    if (!(a.gates || []).length) {
      out.push({ key: 'gates', label: '硬门槛', status: 'neutral', detail: '当前画像未设置硬门槛' });
    }

    var layerTxt = (a.layers || []).filter(function (l) { return l.count > 0; }).map(function (l) {
      return l.name + ' ' + l.hitCount + '/' + l.count;
    }).join(' · ');
    var rate = a.keywordCount ? Math.round(a.hitCount / a.keywordCount * 100) : 0;
    out.push({
      key: 'keywords', label: '关键词覆盖',
      status: !a.keywordCount ? 'neutral' : (rate >= 50 ? 'ok' : rate >= 25 ? 'warn' : 'fail'),
      detail: a.keywordCount
        ? ('命中 ' + a.hitCount + '/' + a.keywordCount + ' 项（' + rate + '%）：' + layerTxt)
        : '当前画像未配置关键词'
    });

    var ex = a.exclusionHits || [];
    out.push({
      key: 'exclude', label: '排除词检查', status: ex.length ? 'warn' : 'ok',
      detail: ex.length
        ? ('命中 ' + ex.length + ' 条：' + ex.map(function (h) { return h.text; }).join('、') + '（每条扣 ' + EXCLUDE_PENALTY_PER_HIT + ' 分，结论降为复核）')
        : '未命中排除词'
    });

    var risks = [];
    if (a.penalty > 0) risks.push('排除词扣分 ' + a.penalty + ' 分');
    (a.negated || []).forEach(function (n) { risks.push('否定表述「' + n.text + '」未计入命中'); });
    if (a.gateStats && a.gateStats.unknown > 0) risks.push('硬门槛待核实 ' + a.gateStats.unknown + ' 项');
    out.push({
      key: 'risk', label: '风险与待核实', status: risks.length ? 'warn' : 'ok',
      detail: risks.length ? risks.join('；') + '，建议人工核对原文' : '未发现待核实门槛、否定表述或排除词命中'
    });
    return out;
  }

  /* ---------------- 需求 / JD 附件解析：关键词、门槛、职责与要求 ---------------- */

  function extractAttachmentInfo(text, templates) {
    var raw = normalizeText(text || '');
    var lower = raw.toLowerCase();
    var out = {
      chars: raw.length, title: '', dept: '', level: '', location: '', headcount: 0,
      education: '', minYears: 0, responsibilities: [], requirements: '', bonus: '',
      keywords: [], templateId: '', templateName: '',
      note: '本地规则解析：按章节标题、句式与词表识别，不是大模型理解；回填后请人工核对。'
    };
    if (!raw) return out;

    function hitTerm(term) {
      var t = String(term || '').trim().toLowerCase();
      if (t.length < 2) return false;
      if (/^[a-z0-9+#./ -]+$/.test(t) && t.length <= 3) {
        try { return new RegExp('(^|[^a-z0-9])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z0-9]|$)').test(lower); }
        catch (e) { return lower.indexOf(t) !== -1; }
      }
      return lower.indexOf(t) !== -1;
    }
    function countHits(term) {
      var t = String(term || '').trim().toLowerCase();
      if (!t || t.length < 2) return 0;
      var n = 0, from = 0, i;
      while ((i = lower.indexOf(t, from)) !== -1) { n++; from = i + t.length; if (n >= 6) break; }
      return n;
    }
    function cleanEdu(lab) {
      var l = ({ '研究生': '硕士', '专科': '大专' })[lab] || lab;
      return EDU_RANK[l] ? l : '';
    }

    function sectionOf(head) {
      var h = String(head || '').trim().replace(/^[（(]?[一二三四五六七八九十\d]{1,2}[、.．)）]\s*/, '');
      if (/^(?:岗位职责|工作职责|职位职责|主要职责|职责描述|工作内容|职位描述|岗位描述|岗位说明|工作描述)$/.test(h)) return 'resp';
      if (/^(?:任职要求|任职资格|岗位要求|职位要求|任职条件|任职标准|素质要求|能力要求|资格条件|我们希望你?)$/.test(h)) return 'req';
      if (/^(?:加分项|优先条件|优先考虑|加分条件)$/.test(h)) return 'bonus';
      if (/^(?:公司简介|关于我们|公司介绍|福利待遇|薪资福利|薪酬福利|团队介绍|公司地址|联系方式|汇报对象|薪资范围)$/.test(h)) return 'ignore';
      return '';
    }

    /* 1) 关键词：模板五层 + 技能词典 + 附件自带「关键词」行 */
    var kwMap = {}, kwList = [];
    function pushKw(text, group, weight) {
      var label = String(text || '').trim();
      if (!label) return;
      var key = label.toLowerCase();
      if (kwMap[key]) {
        if ((Number(weight) || 0) > kwMap[key].weight) kwMap[key].weight = Number(weight) || kwMap[key].weight;
        return;
      }
      var item = { text: label, group: group || 'core', weight: Number(weight) || 3, hits: 0 };
      kwMap[key] = item; kwList.push(item);
    }
    var tpls = Array.isArray(templates) ? templates : [];
    var tplBest = null, bestScore = -1, bestHit = 0;
    tpls.forEach(function (t) {
      var sc = 0, hk = 0;
      LAYER_IDS.forEach(function (id) {
        ((t.job && t.job.keywords && t.job.keywords[id]) || []).forEach(function (k) {
          if (!k || !String(k.text || '').trim() || /^re:/i.test(String(k.text).trim())) return;
          var terms = [k.text].concat(k.synonyms || []);
          if (terms.some(hitTerm)) { sc += Math.max(1, Number(k.weight) || 3); hk++; }
        });
      });
      if (sc > bestScore || (sc === bestScore && hk > bestHit)) { bestScore = sc; bestHit = hk; tplBest = t; }
    });
    if (tplBest) {
      out.templateId = tplBest.id; out.templateName = tplBest.name;
      LAYER_IDS.forEach(function (id) {
        ((tplBest.job && tplBest.job.keywords && tplBest.job.keywords[id]) || []).forEach(function (k) {
          if (!k || !String(k.text || '').trim() || /^re:/i.test(String(k.text).trim())) return;
          var terms = [k.text].concat(k.synonyms || []);
          if (terms.some(hitTerm)) pushKw(k.text, id, Number(k.weight) || 3);
        });
      });
    }
    SKILL_DICT.forEach(function (item) {
      if (!item.terms.some(hitTerm)) return;
      var layer = item.group === 'industry' ? 'industry' : (item.group === 'tools' ? 'plus' : 'core');
      pushKw(item.tag, layer, 3);
    });
    raw.split(/\n+/).forEach(function (line) {
      var m = /^(?:核心)?(?:关键词|关键字)\s*[:：]\s*(.+)$/.exec(String(line).trim());
      if (!m) return;
      String(m[1]).split(/[、,，;；/|]+/).forEach(function (w) {
        w = String(w || '').trim().replace(/^[-–—•·*\d.、)）]+/, '');
        if (w.length >= 2 && w.length <= 20) pushKw(w, 'custom', 3);
      });
    });
    kwList.forEach(function (k) { k.hits = countHits(k.text); });
    var layerOrder = { must: 0, core: 1, industry: 2, achievement: 3, plus: 4, custom: 5 };
    kwList.sort(function (a, b) {
      return (layerOrder[a.group] - layerOrder[b.group]) || (b.weight - a.weight) || (b.hits - a.hits) || (a.text.length - b.text.length);
    });
    out.keywords = kwList.slice(0, 28).map(function (k) { return { text: k.text, group: k.group, weight: k.weight, hits: k.hits }; });

    /* 2) 学历 / 年限 / 元信息 */
    var eduMatch = raw.match(/(博士|硕士|研究生|本科|大专|专科)(?:学历|及其?以上|及以上|以上|或以上)/);
    if (!eduMatch) eduMatch = raw.match(/(?:学历|统招|全日制)[^。；;\n]{0,8}?(博士|硕士|研究生|本科|大专|专科)/);
    if (eduMatch) out.education = cleanEdu(eduMatch[1]);

    var ym = raw.match(/(\d{1,2})\s*年(?:及)?以上[^。；;\n]{0,14}(?:工作|从业|销售|市场|运营|增长|相关|经验|经历)/) ||
      raw.match(/(?:工作年限|工作经验|从业年限)[^0-9\n]{0,4}(\d{1,2})\s*年/);
    if (!ym) ym = raw.match(/经验[^。；;\n]{0,10}?(\d{1,2})\s*年(?:及)?以上/);
    if (ym) { var yv = parseInt(ym[1], 10); if (yv > 0 && yv <= 45) out.minYears = yv; }

    var tm = raw.match(/(?:岗位名称|职位名称|招聘岗位|岗位|职位)\s*[:：]\s*([^\n，,。；;]{2,20})/);
    if (tm) out.title = tm[1].trim();
    if (!out.title) {
      var firstLine = String(raw.split(/\n+/)[0] || '').trim();
      if (firstLine && firstLine.length <= 24 && !/[：:。；;，,]/.test(firstLine) && !/^(?:招聘|职位|岗位)/.test(firstLine)) out.title = firstLine;
    }
    var dm = raw.match(/(?:所属部门|用人部门|需求部门|部门)\s*[:：]\s*([^\n，,。；;]{2,20})/);
    if (dm) out.dept = dm[1].trim();
    var lm = raw.match(/(?:工作地点|工作地址|上班地点|工作城市|地点)\s*[:：]\s*([^\n，,。；;]{2,20})/);
    if (lm) out.location = lm[1].trim();
    var lvm = raw.match(/(?:职级|岗位级别|职位级别)\s*[:：]\s*([^\n，,。；;]{1,20})/);
    if (lvm) out.level = lvm[1].trim();
    var hc = raw.match(/(?:招聘人数|需求人数|招聘数量|需求数量|人数|编制)\s*[:：]?\s*(\d{1,2})\s*(?:人|名)?/);
    if (hc) { var hv = parseInt(hc[1], 10); if (hv >= 1 && hv <= 99) out.headcount = hv; }

    /* 3) 岗位职责 / 任职要求 / 加分项 */
    var respItems = [], reqItems = [], bonusItems = [];
    var metaLine = /^(?:岗位名称|职位名称|招聘岗位|岗位|职位|所属部门|用人部门|需求部门|部门|工作地点|工作地址|上班地点|工作城市|地点|职级|岗位级别|职位级别|招聘人数|需求人数|招聘数量|需求数量|人数|编制|薪资范围|汇报对象|发布日期|发布时间|有效期)$/;
    var reqHint = /(?:本科|硕士|大专|专科|博士|研究生|年以上|熟悉|精通|掌握|具备|了解|优先|相关专业|学历|英语|证书|能力要求)/;
    var respHint = /(?:负责|主导|统筹|制定|搭建|推进|完成|拓展|维护|开发|分析|建设|落地|协调|管理|规划|执行|跟进)/;

    function cleanItem(s) {
      return String(s || '')
        .replace(/^[\s\u3000]+/, '')
        .replace(/^(?:[-–—•·*●▪◦>]+|\(?\d{1,2}[)）.、．]|[（(][一二三四五六七八九十\d]{1,3}[)）]|[一二三四五六七八九十]{1,3}[、.．])\s*/, '')
        .replace(/[。；;，,、\s]+$/, '')
        .trim();
    }
    function pushItem(arr, s, maxN) {
      var t = cleanItem(s);
      if (!t || t.length < 4 || t.length > 160 || arr.indexOf(t) !== -1 || arr.length >= maxN) return;
      arr.push(t);
    }
    function addChunks(target, content) {
      String(content || '').split(/[；;]+/).forEach(function (chunk) {
        chunk = chunk.trim();
        if (!chunk) return;
        if (chunk.length > 90) {
          chunk.split(/[。]+/).forEach(function (sub) { addOne(target, sub); });
        } else addOne(target, chunk);
      });
    }
    function addOne(target, s) {
      if (target === 'resp') pushItem(respItems, s, 10);
      else if (target === 'req') pushItem(reqItems, s, 12);
      else if (target === 'bonus') pushItem(bonusItems, s, 5);
    }

    var sec = '';
    raw.split(/\n+/).forEach(function (lineRaw) {
      var line = String(lineRaw || '').replace(/^[\s\u3000]+|[\s\u3000]+$/g, '');
      if (!line) return;
      if (/^(?:核心)?(?:关键词|关键字)\s*[:：]/.test(line)) return;
      var m = /^([^：:]{2,18})[：:]\s*(.*)$/.exec(line);
      var content = line, head = '';
      if (m) {
        head = m[1].replace(/^[（(]?[一二三四五六七八九十\d]{1,2}[、.．)）]\s*/, '').trim();
        var sk = sectionOf(head);
        if (sk) { sec = sk; content = m[2] || ''; }
        else if (metaLine.test(head)) return;
        else if (sec && /^[（(]?[一二三四五六七八九十\d]{1,2}[、.．)）]/.test(m[1].trim())) content = m[2] || '';
      } else {
        var sk2 = sectionOf(line);
        if (sk2) { sec = sk2; return; }
      }
      if (sec === 'ignore' || !content) return;
      var target = sec;
      if (!target) {
        var isReq = reqHint.test(content), isResp = respHint.test(content);
        if (isReq && !isResp) target = 'req';
        else if (isResp) target = 'resp';
        else if (isReq) target = 'req';
        else return;
      }
      addChunks(target, content);
    });

    out.responsibilities = respItems;
    out.requirements = reqItems.join('\n');
    out.bonus = bonusItems.join('\n');
    return out;
  }

  var api = {
    version: ENGINE_VERSION,
    MATCH_TAGS: MATCH_TAGS,
    MATCH_TAG_LABELS: MATCH_TAG_LABELS,
    MATCH_BANDS: MATCH_BANDS,
    SKILL_GROUPS: SKILL_GROUPS,
    SKILL_DICT: SKILL_DICT,
    LAYERS: LAYERS,
    LAYER_IDS: LAYER_IDS,
    LAYERS_BY_ID: LAYERS_BY_ID,
    EDU_RANK: EDU_RANK,
    EDU_OPTIONS: EDU_OPTIONS,
    DEFAULT_LAYER_WEIGHTS: DEFAULT_LAYER_WEIGHTS,
    DEFAULT_THRESHOLDS: DEFAULT_THRESHOLDS,
    EXCLUDE_PENALTY_PER_HIT: EXCLUDE_PENALTY_PER_HIT,
    EXCLUDE_PENALTY_CAP: EXCLUDE_PENALTY_CAP,
    MIN_RESUME_LENGTH: MIN_RESUME_LENGTH,
    CONCLUSION_LABELS: CONCLUSION_LABELS,
    DECISION_LABELS: DECISION_LABELS,
    PROHIBITED_PATTERN: PROHIBITED_PATTERN,
    normalizeText: normalizeText,
    hashText: hashText,
    maskPhone: maskPhone,
    maskEmail: maskEmail,
    kwLabel: kwLabel,
    normalizeThresholds: normalizeThresholds,
    splitSentences: splitSentences,
    extractName: extractName,
    extractEducation: extractEducation,
    extractYears: extractYears,
    extractAge: extractAge,
    extractSkills: extractSkills,
    extractProfile: extractProfile,
    analyzeResume: analyzeResume,
    applyExtractedCorrections: applyExtractedCorrections,
    explainMatch: explainMatch,
    suggestProfile: suggestProfile,
    buildInterviewForm: buildInterviewForm,
    analyzeInterviewNotes: analyzeInterviewNotes,
    extractAttachmentInfo: extractAttachmentInfo,
    validateJob: validateJob,
    matchTag: matchTag,
    buildChecklist: buildChecklist
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.RecruitEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
