/* 初筛台 · 招聘初筛工作台 交互层 */
(function () {
  'use strict';

  var E = window.RecruitEngine, D = window.RecruitData;
  if (!E || !D) {
    document.getElementById('view').innerHTML = '<div style="padding:48px;font-family:sans-serif">核心脚本未能加载，请确认 data.js 与 engine.js 位于同一目录。</div>';
    return;
  }

  /* 云端数据表（资料库数据表 ID 由平台在保存时写入） */
  var DB_JOBS = 'rUC8yYYrzbTpnJRevutfcQ';
  var DB_CANDIDATES = 'e9ZO4oICHjSBKg75zOnxNn';
  var DB_REQUISITIONS = 'WXOmpY7oOeunpXXCvwgO4p';
  var DB_PROJECTS = 'OgiKduhJ3syYaRdHgkv8hF';
  var DB_JDS = 'kCLvcuiosYkSz8gSd4OUWi';
  var DB_TALENTS = 'kPwOjWgGThosI4BXzRh9Fs';
  var DB_FORMS = 'BfGwpXN20ARhsBgnTWAF9g';
  var DB_NOTES = 'RiEZGYCFYA6m2FIoTgCsUN';
  var DB_LOG = '6HWepaFZ49wHNlrqw88zNp';
  var DB_META = 'RGlsxaVVl42YxQk3uEPisc';
  var CLOUD_DB_IDS = [DB_JOBS, DB_CANDIDATES, DB_REQUISITIONS, DB_PROJECTS, DB_JDS, DB_TALENTS, DB_FORMS, DB_NOTES, DB_LOG, DB_META];
  /* 本机只保留界面偏好与未提交的表单草稿 */
  var LEGACY_STORAGE_KEY = 'chushaitai.workbench.v1';
  var LEGACY_DISMISS_KEY = 'chushaitai.legacy.dismissed';
  var ACTIVE_JOB_KEY = 'chushaitai.activeJob';
  var DRAFT_KEY = 'chushaitai.draft.paste';
  var smart = (typeof window !== 'undefined' && window.__SMART_PAGE__) ? window.__SMART_PAGE__ : null;
  var db = (smart && smart.database) ? smart.database : null;
  var SOURCE_LABELS = { file: '上传文件', paste: '粘贴文本', sample: '示例简历' };
  var CHANNEL_OPTIONS = ['未标记', 'BOSS直聘', '猎聘', '智联招聘', '前程无忧', '内推', '猎头', '校园招聘', '公众号/社群', '招聘会', '其他'];
  var INTERVIEW_ROUNDS = ['初试', '复试', '终试', 'HR 面'];
  var CHANNEL_SAVE_LABELS = { pass: '通过', review: '复核', reject: '不通过' };
  var ATTACH_GROUP_LABELS = { must: '必备', core: '核心', industry: '行业', achievement: '业绩', plus: '加分', custom: '附件' };
  var VIEW_NAMES = ['overview', 'projects', 'jd', 'pool', 'ai', 'review', 'interview', 'talent', 'profile', 'import', 'channels', 'audit', 'about'];

  /* 简历资源池阶段：已导入 → 待筛选 → 人工复核 → 推荐中 */
  var STAGES = [
    { id: 'imported', label: '已导入', desc: '已解析并打上技能标签，等待进入筛选队列' },
    { id: 'queued', label: '待筛选', desc: '已进入 AI 筛选队列，等待按人才画像逐条盘点' },
    { id: 'review', label: '人工复核', desc: 'AI 已完成逐条盘点与标注，等待人工确认' },
    { id: 'recommended', label: '推荐中', desc: '人工确认通过，进入推荐流程' }
  ];
  var STAGE_LABELS = {}, STAGE_ORDER = {}, STAGE_DESC = {};
  STAGES.forEach(function (s, i) { STAGE_LABELS[s.id] = s.label; STAGE_ORDER[s.id] = i; STAGE_DESC[s.id] = s.desc; });
  var REQ_STATUS = { submitted: '已提报', converted: '已转项目', closed: '已关闭' };
  var PROJECT_STATUS = { active: '进行中', paused: '已暂停', done: '已完成' };
  var JD_STATUS = { draft: '草稿', published: '已发布', closed: '已关闭' };
  var PRIORITY_LABELS = { high: '高', mid: '中', low: '低' };
  var JOB_FAMILIES = [['sales', '销售', 'tpl-ka-sales'], ['marketing', '市场', 'tpl-marketing'], ['operations', '运营', 'tpl-operations'], ['growth', '增长', 'tpl-growth'], ['other', '其他', 'tpl-ka-sales']];
  var JOB_FAMILY_LABELS = {}; JOB_FAMILIES.forEach(function (f) { JOB_FAMILY_LABELS[f[0]] = f[1]; });

  var ICONS = {
    overview: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/></svg>',
    projects: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7.2" width="18" height="13" rx="2"/><path d="M8.5 7V5.2A1.2 1.2 0 0 1 9.7 4h4.6a1.2 1.2 0 0 1 1.2 1.2V7"/><path d="M3 12.4h18"/><path d="M10.5 12.4v2.2h3v-2.2"/></svg>',
    jd: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 3.5h7.6l4.4 4.4v11.6a1 1 0 0 1-1 1H6.5a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z"/><path d="M14 3.5V8h4.4"/><path d="M9 12.2h6M9 15.4h4.4"/></svg>',
    pool: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.4-3 2.7-4.8 5.5-4.8s5.1 1.8 5.5 4.8"/><path d="M16 5.5a3 3 0 0 1 0 5.8"/><path d="M17.5 14.6c1.6.4 2.8 1.9 3 3.9"/></svg>',
    ai: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.8l1.9 4.3 4.3 1.9-4.3 1.9L12 16.2l-1.9-4.3L5.8 10l4.3-1.9L12 3.8z"/><path d="M18.2 15.2l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8.8-1.8z"/></svg>',
    review: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9.2h8M8 13h5.2"/><path d="M8.2 16.6l1.7 1.7 3.2-3.4"/></svg>',
    talent: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.6l2.5 5.1 5.6.8-4 4 .9 5.6-5-2.6-5 2.6.9-5.6-4-4 5.6-.8L12 3.6z"/></svg>',
    profile: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/><path d="M4 12h5M13 12h7"/><circle cx="11" cy="12" r="2"/></svg>',
    import: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4"/><path d="M8 8l4-4 4 4"/><path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15"/></svg>',
    audit: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.4-3 8.2-7 10-4-1.8-7-5.6-7-10V6l7-3z"/><path d="M8.8 12.2l2.2 2.2 4.3-4.6"/></svg>',
    about: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.6"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r=".9" fill="currentColor" stroke="none"/></svg>',
    interview: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-7l-4.5 3.5v-3.5H5A1.5 1.5 0 0 1 3.5 15V6A1.5 1.5 0 0 1 5 4.5z"/><path d="M8 8.5h8M8 12h5"/></svg>',
    channels: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V9"/><path d="M10 19V5"/><path d="M16 19v-7"/><path d="M20.5 19H3.5"/><path d="M4 6.5l6-2.5 6 4.5 5-3"/></svg>'
  };

  /* ---------------- 基础工具 ---------------- */

  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function uid(prefix) { return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7); }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function round1(n) { return Math.round(n * 10) / 10; }
  function fmtNum(n) { var x = Number(n); if (!isFinite(x)) return '0'; return String(Math.round(x * 10) / 10); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function escapeRegExp(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function highlight(text, term) {
    var safe = esc(text);
    if (!term) return safe;
    try {
      var re = new RegExp(escapeRegExp(esc(term)), 'i');
      if (re.test(safe)) return safe.replace(re, function (m) { return '<mark>' + m + '</mark>'; });
    } catch (e) { /* ignore */ }
    return safe;
  }
  function fmtDateTime(iso) {
    var d = new Date(iso); if (isNaN(d.getTime())) return '—';
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function fmtShort(iso) {
    var d = new Date(iso); if (isNaN(d.getTime())) return '—';
    return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function stamp() {
    var d = new Date();
    return '' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes());
  }
  function fmtSize(bytes) {
    var b = Number(bytes) || 0;
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / 1024 / 1024).toFixed(1) + ' MB';
  }
  function safeFileName(s) { return String(s || '').replace(/[\\/:*?"<>|]/g, '_'); }
  function downloadText(text, fileName, mime) {
    var blob = new Blob([text], { type: (mime || 'text/plain') + ';charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a'); a.href = url; a.download = fileName;
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 400);
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea'); ta.value = text;
      ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function countKeywords(job) {
    var n = 0;
    E.LAYER_IDS.forEach(function (id) {
      (job.keywords[id] || []).forEach(function (k) { if (k && String(k.text || '').trim()) n++; });
    });
    return n;
  }
  function conclusionPill(conclusion, extraClass) {
    return '<span class="pill pill-' + conclusion + ' ' + (extraClass || '') + '"><i class="dot"></i>' + E.CONCLUSION_LABELS[conclusion] + '</span>';
  }
  function emptyNote(title, text) {
    return '<div class="mini-empty"><b>' + esc(title) + '</b><span>' + esc(text) + '</span></div>';
  }

  /* ---------------- 存储与状态 ---------------- */

  function detectStorage() {
    try { localStorage.setItem('__cs_probe__', '1'); localStorage.removeItem('__cs_probe__'); return true; }
    catch (e) { return false; }
  }
  var storageAvailable = detectStorage();
  var storageWarned = false;

  function normalizeKeywords(k) {
    E.LAYER_IDS.forEach(function (id) {
      k[id] = (k[id] || []).map(function (x) {
        return { text: String(x && x.text != null ? x.text : ''), synonyms: Array.isArray(x && x.synonyms) ? x.synonyms.slice() : [], weight: Number(x && x.weight) || 3 };
      });
    });
    return k;
  }
  function uniqueJobName(base, existing) {
    base = String(base || '未命名岗位').trim() || '未命名岗位';
    var names = (existing || []).map(function (n) { return String(n || ''); });
    if (names.indexOf(base) === -1) return base;
    for (var i = 2; i < 100; i++) {
      var name = base + '（' + i + '）';
      if (names.indexOf(name) === -1) return name;
    }
    return base + '（' + Date.now() + '）';
  }
  function jobFromTemplate(tpl, existingNames, nowIso) {
    var now = nowIso || new Date().toISOString();
    var job = clone(tpl.job);
    job.id = uid('job'); job.templateId = tpl.id;
    job.name = uniqueJobName(job.name, existingNames || []);
    job.createdAt = now; job.updatedAt = now;
    job.keywords = normalizeKeywords(job.keywords);
    return job;
  }
  function freshState() {
    var now = new Date().toISOString();
    var tpl = D.TEMPLATES[0];
    var job = jobFromTemplate(tpl, [], now);
    return {
      version: 3, jobs: [job], activeJobId: job.id, candidates: [],
      requisitions: [], projects: [], jds: [], talents: [], interviewForms: [], interviewNotes: [],
      counters: { req: 0, project: 0, jd: 0 },
      log: [{ id: uid('log'), at: now, action: '初始化工作台', target: job.name, detail: '按模板「' + tpl.name + '」创建默认人才画像' }],
      meta: { createdAt: now }
    };
  }
  function validateBackupState(s) {
    if (!s || typeof s !== 'object') return '缺少 state 对象';
    if (!Array.isArray(s.jobs) || !s.jobs.length) return '缺少岗位画像';
    if (!Array.isArray(s.candidates)) return '缺少候选人列表';
    for (var i = 0; i < s.jobs.length; i++) {
      var j = s.jobs[i];
      if (!j || !j.id || !j.name || !j.keywords || !j.layerWeights || !j.gates || !j.thresholds) return '岗位画像结构不完整（第 ' + (i + 1) + ' 个）';
      for (var k = 0; k < E.LAYER_IDS.length; k++) {
        if (!Array.isArray(j.keywords[E.LAYER_IDS[k]])) return '岗位「' + j.name + '」缺少关键词层：' + E.LAYER_IDS[k];
      }
      if (!Array.isArray(j.exclude)) j.exclude = [];
    }
    for (var c = 0; c < s.candidates.length; c++) {
      var cd = s.candidates[c];
      if (!cd || !cd.id || !cd.jobId || !cd.rawText || !cd.analysis || !Array.isArray(cd.analysis.layers)) return '候选人记录结构不完整（第 ' + (c + 1) + ' 条）';
    }
    return '';
  }
  function normalizeState(s) {
    if (!s.jobs.some(function (j) { return j.id === s.activeJobId; })) s.activeJobId = s.jobs[0].id;
    if (!Array.isArray(s.log)) s.log = [];
    if (!s.meta || typeof s.meta !== 'object') s.meta = {};
    ['requisitions', 'projects', 'jds', 'talents', 'interviewForms', 'interviewNotes'].forEach(function (k) { if (!Array.isArray(s[k])) s[k] = []; });
    if (!s.counters || typeof s.counters !== 'object') s.counters = {};
    ['req', 'project', 'jd'].forEach(function (k) { if (!isFinite(Number(s.counters[k]))) s.counters[k] = 0; });
    s.version = 3;
    s.candidates.forEach(function (c) {
      if (!c.decision) c.decision = 'pending';
      if (c.decisionNote == null) c.decisionNote = '';
      if (c.decisionAt == null) c.decisionAt = '';
      if (c.jobUpdatedAt == null) c.jobUpdatedAt = '';
      if (!c.source) c.source = 'paste';
      if (!c.channel) c.channel = '未标记';
      if (!c.corrections || typeof c.corrections !== 'object') c.corrections = {};
      if (STAGE_ORDER[c.stage] === undefined) c.stage = 'imported';
      if (!Array.isArray(c.stageHistory) || !c.stageHistory.length) {
        c.stageHistory = [{ stage: c.stage, at: c.importedAt || new Date().toISOString(), note: '旧记录迁移' }];
      }
      if (c.aiScreen === undefined) c.aiScreen = null;
      var ex = c.analysis && c.analysis.extracted ? c.analysis.extracted : null;
      if (ex) {
        if (ex.age === undefined) ex.age = E.extractAge(String(c.rawText || ''));
        if (!Array.isArray(ex.skills)) ex.skills = E.extractSkills(String(c.rawText || ''));
      }
    });
    s.requisitions.forEach(function (r) {
      if (!REQ_STATUS[r.status]) r.status = 'submitted';
      if (r.headcount == null) r.headcount = 1;
      if (!r.priority) r.priority = 'mid';
      if (!r.jobFamily) r.jobFamily = 'other';
    });
    s.projects.forEach(function (p) {
      if (!PROJECT_STATUS[p.status]) p.status = 'active';
      if (p.headcount == null) p.headcount = 1;
      if (!p.priority) p.priority = 'mid';
    });
    s.jds.forEach(function (j) {
      if (!JD_STATUS[j.status]) j.status = 'draft';
      if (typeof j.responsibilities === 'string') j.responsibilities = j.responsibilities.split(/\n+/).map(function (x) { return x.replace(/^\s*[-•·\d.、]+\s*/, '').trim(); }).filter(Boolean);
      if (!Array.isArray(j.responsibilities)) j.responsibilities = [];
      if (j.requirements == null) j.requirements = '';
      if (j.bonus == null) j.bonus = '';
      if (!j.code) j.code = 'JD-未编号';
      if (!j.updatedAt) j.updatedAt = j.createdAt || new Date().toISOString();
    });
    s.talents.forEach(function (t) {
      if (!Array.isArray(t.skills)) t.skills = [];
      if (!Array.isArray(t.matchReasons)) t.matchReasons = [];
      if (!Array.isArray(t.mismatches)) t.mismatches = [];
      if (!t.channel) t.channel = '';
      if (E.MATCH_TAG_LABELS[t.tag] === undefined) t.tag = 'manual';
    });
    s.jobs.forEach(function (j) {
      j.keywords = normalizeKeywords(j.keywords);
      if (!j.createdAt) j.createdAt = new Date().toISOString();
      if (!j.updatedAt) j.updatedAt = j.createdAt;
    });
    return s;
  }
  /* ---------------- 云端数据层：资料库数据表读写与同步 ---------------- */

  var cloud = {
    ready: false, loading: false, error: '', writing: false, dirty: false,
    flushTimer: null, retryTimer: null, rowIds: {}, snapshot: {}
  };
  var remoteTimer = null;

  var CLOUD_TABLE_KEYS = ['jobs', 'candidates', 'requisitions', 'projects', 'jds', 'talents', 'interviewForms', 'interviewNotes', 'log', 'meta'];

  var CLOUD_TABLES = {
    jobs: {
      props: function (j) {
        return {
          '记录ID': { text: String(j.id) },
          '岗位名称': { text: String(j.name || '') },
          '部门': { text: String(j.dept || '') },
          '数据': { text: JSON.stringify(j) }
        };
      }
    },
    candidates: {
      props: function (c) {
        var p = {
          '记录ID': { text: String(c.id) },
          '姓名': { text: String(c.name || '') },
          '岗位': { text: String(c.jobName || '') },
          '阶段': { text: String(STAGE_LABELS[c.stage] || c.stage || '') },
          '导入时间': { text: String(c.importedAt || '') },
          '数据': { text: JSON.stringify(c) }
        };
        if (c.analysis && typeof c.analysis.score === 'number') p['匹配分'] = { number: c.analysis.score };
        return p;
      }
    },
    requisitions: {
      props: function (r) {
        return {
          '记录ID': { text: String(r.id) },
          '编号': { text: String(r.code || '') },
          '岗位名称': { text: String(r.title || '') },
          '部门': { text: String(r.dept || '') },
          '状态': { text: String(REQ_STATUS[r.status] || r.status || '') },
          '数据': { text: JSON.stringify(r) }
        };
      }
    },
    projects: {
      props: function (p) {
        return {
          '记录ID': { text: String(p.id) },
          '编号': { text: String(p.code || '') },
          '项目名称': { text: String(p.name || '') },
          '状态': { text: String(PROJECT_STATUS[p.status] || p.status || '') },
          '数据': { text: JSON.stringify(p) }
        };
      }
    },
    jds: {
      props: function (j) {
        return {
          '记录ID': { text: String(j.id) },
          '编号': { text: String(j.code || '') },
          '标题': { text: String(j.title || '') },
          '状态': { text: String(JD_STATUS[j.status] || j.status || '') },
          '数据': { text: JSON.stringify(j) }
        };
      }
    },
    talents: {
      props: function (t) {
        return {
          '记录ID': { text: String(t.id) },
          '姓名': { text: String(t.name || '') },
          '岗位': { text: String(t.jobName || '') },
          '匹配标签': { text: String(E.MATCH_TAG_LABELS[t.tag] || t.tag || '') },
          '数据': { text: JSON.stringify(t) }
        };
      }
    },
    interviewForms: {
      props: function (f) {
        return {
          '记录ID': { text: String(f.id) },
          '候选人': { text: String(f.candidateName || '') },
          '岗位': { text: String(f.jobName || '') },
          '数据': { text: JSON.stringify(f) }
        };
      }
    },
    interviewNotes: {
      props: function (n) {
        return {
          '记录ID': { text: String(n.id) },
          '候选人': { text: String(n.candidateName || '') },
          '岗位': { text: String(n.jobName || '') },
          '数据': { text: JSON.stringify(n) }
        };
      }
    },
    log: {
      props: function (l) {
        return {
          '记录ID': { text: String(l.id) },
          '时间': { text: String(l.at || '') },
          '动作': { text: String(l.action || '') },
          '对象': { text: String(l.target || '') },
          '详情': { text: String(l.detail || '') },
          '数据': { text: JSON.stringify(l) }
        };
      }
    },
    meta: {
      props: function (m) {
        return {
          '记录ID': { text: 'meta' },
          '数据': { text: JSON.stringify({ counters: (m && m.counters) || {}, meta: (m && m.meta) || {} }) }
        };
      }
    }
  };

  function cloudQuery(key, startCursor, filter) {
    if (key === 'jobs') return db.query({ databaseId: DB_JOBS, pageSize: 200, startCursor: startCursor, filter: filter });
    if (key === 'candidates') return db.query({ databaseId: DB_CANDIDATES, pageSize: 200, startCursor: startCursor, filter: filter });
    if (key === 'requisitions') return db.query({ databaseId: DB_REQUISITIONS, pageSize: 200, startCursor: startCursor, filter: filter });
    if (key === 'projects') return db.query({ databaseId: DB_PROJECTS, pageSize: 200, startCursor: startCursor, filter: filter });
    if (key === 'jds') return db.query({ databaseId: DB_JDS, pageSize: 200, startCursor: startCursor, filter: filter });
    if (key === 'talents') return db.query({ databaseId: DB_TALENTS, pageSize: 200, startCursor: startCursor, filter: filter });
    if (key === 'interviewForms') return db.query({ databaseId: DB_FORMS, pageSize: 200, startCursor: startCursor, filter: filter });
    if (key === 'interviewNotes') return db.query({ databaseId: DB_NOTES, pageSize: 200, startCursor: startCursor, filter: filter });
    if (key === 'log') return db.query({ databaseId: DB_LOG, pageSize: 200, startCursor: startCursor, filter: filter });
    return db.query({ databaseId: DB_META, pageSize: 200, startCursor: startCursor, filter: filter });
  }
  function cloudAdd(key, properties) {
    if (key === 'jobs') return db.addRecord({ databaseId: DB_JOBS, properties: properties });
    if (key === 'candidates') return db.addRecord({ databaseId: DB_CANDIDATES, properties: properties });
    if (key === 'requisitions') return db.addRecord({ databaseId: DB_REQUISITIONS, properties: properties });
    if (key === 'projects') return db.addRecord({ databaseId: DB_PROJECTS, properties: properties });
    if (key === 'jds') return db.addRecord({ databaseId: DB_JDS, properties: properties });
    if (key === 'talents') return db.addRecord({ databaseId: DB_TALENTS, properties: properties });
    if (key === 'interviewForms') return db.addRecord({ databaseId: DB_FORMS, properties: properties });
    if (key === 'interviewNotes') return db.addRecord({ databaseId: DB_NOTES, properties: properties });
    if (key === 'log') return db.addRecord({ databaseId: DB_LOG, properties: properties });
    return db.addRecord({ databaseId: DB_META, properties: properties });
  }
  function cloudUpdate(key, recordId, properties) {
    if (key === 'jobs') return db.updateRecord({ databaseId: DB_JOBS, recordId: recordId, properties: properties });
    if (key === 'candidates') return db.updateRecord({ databaseId: DB_CANDIDATES, recordId: recordId, properties: properties });
    if (key === 'requisitions') return db.updateRecord({ databaseId: DB_REQUISITIONS, recordId: recordId, properties: properties });
    if (key === 'projects') return db.updateRecord({ databaseId: DB_PROJECTS, recordId: recordId, properties: properties });
    if (key === 'jds') return db.updateRecord({ databaseId: DB_JDS, recordId: recordId, properties: properties });
    if (key === 'talents') return db.updateRecord({ databaseId: DB_TALENTS, recordId: recordId, properties: properties });
    if (key === 'interviewForms') return db.updateRecord({ databaseId: DB_FORMS, recordId: recordId, properties: properties });
    if (key === 'interviewNotes') return db.updateRecord({ databaseId: DB_NOTES, recordId: recordId, properties: properties });
    if (key === 'log') return db.updateRecord({ databaseId: DB_LOG, recordId: recordId, properties: properties });
    return db.updateRecord({ databaseId: DB_META, recordId: recordId, properties: properties });
  }
  function cloudDelete(key, recordId) {
    if (key === 'jobs') return db.deleteRecord({ databaseId: DB_JOBS, recordId: recordId });
    if (key === 'candidates') return db.deleteRecord({ databaseId: DB_CANDIDATES, recordId: recordId });
    if (key === 'requisitions') return db.deleteRecord({ databaseId: DB_REQUISITIONS, recordId: recordId });
    if (key === 'projects') return db.deleteRecord({ databaseId: DB_PROJECTS, recordId: recordId });
    if (key === 'jds') return db.deleteRecord({ databaseId: DB_JDS, recordId: recordId });
    if (key === 'talents') return db.deleteRecord({ databaseId: DB_TALENTS, recordId: recordId });
    if (key === 'interviewForms') return db.deleteRecord({ databaseId: DB_FORMS, recordId: recordId });
    if (key === 'interviewNotes') return db.deleteRecord({ databaseId: DB_NOTES, recordId: recordId });
    if (key === 'log') return db.deleteRecord({ databaseId: DB_LOG, recordId: recordId });
    return db.deleteRecord({ databaseId: DB_META, recordId: recordId });
  }

  function loadTable(key, startCursor, acc, guard) {
    acc = acc || [];
    guard = guard || 0;
    if (guard > 100) return Promise.resolve(acc);
    return cloudQuery(key, startCursor, undefined).then(function (res) {
      var rows = (res && res.results) ? res.results : [];
      acc = acc.concat(rows);
      var next = res ? res.nextCursor : null;
      if (res && res.hasMore && next && next !== startCursor && rows.length) {
        return loadTable(key, next, acc, guard + 1);
      }
      return acc;
    });
  }
  function loadAllTables() {
    var result = {};
    var chain = Promise.resolve();
    CLOUD_TABLE_KEYS.forEach(function (key) {
      chain = chain.then(function () {
        return loadTable(key).then(function (rows) { result[key] = rows; });
      });
    });
    return chain.then(function () { return result; });
  }

  function parseRowPayload(row) {
    if (!row) return null;
    var raw = row['数据'];
    if (raw == null || raw === '') return null;
    try { return JSON.parse(String(raw)); } catch (e) { return null; }
  }

  function applyCloudRows(rowsByKey) {
    var s = {
      version: 3, jobs: [], activeJobId: '',
      candidates: [], requisitions: [], projects: [], jds: [], talents: [], interviewForms: [], interviewNotes: [],
      counters: { req: 0, project: 0, jd: 0 }, log: [], meta: {}
    };
    var rowIds = {}, snapshot = {};
    CLOUD_TABLE_KEYS.forEach(function (key) {
      rowIds[key] = {}; snapshot[key] = {};
      var seen = {};
      (rowsByKey[key] || []).forEach(function (row) {
        var bizId = row ? String(row['记录ID'] == null ? '' : row['记录ID']) : '';
        if (!bizId) return;
        if (seen[bizId]) return;
        seen[bizId] = true;
        var payload = parseRowPayload(row);
        if (!payload) return;
        if (row._id) rowIds[key][bizId] = String(row._id);
        snapshot[key][bizId] = JSON.stringify(payload);
        if (key === 'meta') {
          if (payload.counters && typeof payload.counters === 'object') s.counters = payload.counters;
          if (payload.meta && typeof payload.meta === 'object') s.meta = payload.meta;
        } else {
          s[key].push(payload);
        }
      });
    });
    cloud.rowIds = rowIds;
    cloud.snapshot = snapshot;
    if (!s.jobs.length) return { empty: true };
    s.jobs.sort(function (a, b) { return String(a.createdAt || '').localeCompare(String(b.createdAt || '')); });
    s.candidates.sort(function (a, b) { return String(a.importedAt || '').localeCompare(String(b.importedAt || '')); });
    s.requisitions.sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
    s.projects.sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
    s.jds.sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
    s.talents.sort(function (a, b) { return String(a.depositedAt || '').localeCompare(String(b.depositedAt || '')); });
    s.interviewForms.sort(function (a, b) { return String(a.createdAt || '').localeCompare(String(b.createdAt || '')); });
    s.interviewNotes.sort(function (a, b) { return String(a.at || '').localeCompare(String(b.at || '')); });
    s.log.sort(function (a, b) { return String(a.at || '').localeCompare(String(b.at || '')); });
    state = normalizeState(s);
    var savedJob = '';
    try { savedJob = localStorage.getItem(ACTIVE_JOB_KEY) || ''; } catch (e) { savedJob = ''; }
    if (savedJob && state.jobs.some(function (j) { return j.id === savedJob; })) state.activeJobId = savedJob;
    return { empty: false };
  }

  function buildCloudOps() {
    var ops = [];
    CLOUD_TABLE_KEYS.forEach(function (key) {
      var snap = cloud.snapshot[key] || {};
      var cur = {};
      if (key === 'meta') {
        cur['meta'] = JSON.stringify({ counters: state.counters || {}, meta: state.meta || {} });
      } else {
        (state[key] || []).forEach(function (item) {
          if (item && item.id) cur[String(item.id)] = JSON.stringify(item);
        });
      }
      Object.keys(cur).forEach(function (id) {
        if (snap[id] === cur[id]) return;
        var payload = JSON.parse(cur[id]);
        ops.push({ type: snap[id] === undefined ? 'add' : 'update', key: key, id: id, json: cur[id], props: CLOUD_TABLES[key].props(payload) });
      });
      Object.keys(snap).forEach(function (id) {
        if (!(id in cur)) ops.push({ type: 'delete', key: key, id: id });
      });
    });
    return ops;
  }

  function resolveRowId(key, bizId) {
    var filter = { property: { property: '记录ID', text: { equals: bizId } } };
    return cloudQuery(key, undefined, filter).then(function (res) {
      var rows = (res && res.results) ? res.results : [];
      if (rows.length && rows[0]._id) {
        if (!cloud.rowIds[key]) cloud.rowIds[key] = {};
        cloud.rowIds[key][bizId] = String(rows[0]._id);
      }
    });
  }
  function cloudInsert(op) {
    return cloudAdd(op.key, op.props).then(function (res) {
      var newId = res && (res.id || res.recordId || res._id || (res.result && (res.result.id || res.result._id)));
      if (newId) {
        if (!cloud.rowIds[op.key]) cloud.rowIds[op.key] = {};
        cloud.rowIds[op.key][op.id] = String(newId);
        return null;
      }
      return resolveRowId(op.key, op.id);
    });
  }
  function applyCloudOp(op) {
    if (op.type === 'delete') {
      var delId = cloud.rowIds[op.key] && cloud.rowIds[op.key][op.id];
      if (!delId) return Promise.resolve();
      return cloudDelete(op.key, delId).then(function () {
        if (cloud.rowIds[op.key]) delete cloud.rowIds[op.key][op.id];
      });
    }
    var rowId = cloud.rowIds[op.key] && cloud.rowIds[op.key][op.id];
    if (op.type === 'update' && rowId) return cloudUpdate(op.key, rowId, op.props);
    return cloudInsert(op);
  }
  function runCloudOps(ops) {
    var failed = 0;
    var chain = Promise.resolve();
    ops.forEach(function (op) {
      chain = chain.then(function () {
        if (failed) return null;
        return applyCloudOp(op).then(function () {
          if (!cloud.snapshot[op.key]) cloud.snapshot[op.key] = {};
          if (op.type === 'delete') delete cloud.snapshot[op.key][op.id];
          else cloud.snapshot[op.key][op.id] = op.json;
        }).catch(function (err) {
          failed++;
          console.error('[cloud] 写入失败:', op.key, op.type, op.id, err);
        });
      });
    });
    return chain.then(function () { return failed; });
  }

  function flushCloud() {
    if (!db || cloud.writing || !cloud.ready) return;
    var ops = buildCloudOps();
    if (!ops.length) { cloud.dirty = false; updateStorageChip(); return; }
    cloud.writing = true;
    cloud.dirty = false;
    cloud.error = '';
    updateStorageChip();
    runCloudOps(ops).then(function (failed) {
      cloud.writing = false;
      if (failed) {
        cloud.error = '云端同步失败，稍后自动重试';
        cloud.dirty = true;
        if (cloud.retryTimer) clearTimeout(cloud.retryTimer);
        cloud.retryTimer = setTimeout(function () { cloud.retryTimer = null; flushCloud(); }, 3000);
      } else if (cloud.dirty && !cloud.flushTimer) {
        cloud.flushTimer = setTimeout(function () { cloud.flushTimer = null; flushCloud(); }, 120);
      }
      updateStorageChip();
    });
  }

  function persist() {
    if (!db) return false;
    if (storageAvailable && state.activeJobId) {
      try { localStorage.setItem(ACTIVE_JOB_KEY, state.activeJobId); } catch (e) { /* ignore */ }
    }
    cloud.dirty = true;
    if (cloud.flushTimer) clearTimeout(cloud.flushTimer);
    cloud.flushTimer = setTimeout(function () { cloud.flushTimer = null; flushCloud(); }, 180);
    updateStorageChip();
    return true;
  }

  function updateStorageChip() {
    var chip = qs('#storage-chip');
    if (!chip) return;
    var cls = 'ok', text = '云端已同步 · 自动保存';
    if (!db) { cls = 'warn'; text = '云端未连接 · 无法保存'; }
    else if (!cloud.ready || cloud.loading) { cls = 'warn'; text = '正在加载云端数据…'; }
    else if (cloud.error) { cls = 'warn'; text = cloud.error; }
    else if (cloud.writing || cloud.dirty || cloud.flushTimer) { cls = 'warn'; text = '正在同步到云端…'; }
    chip.innerHTML = '<span class="status-dot ' + cls + '"></span>' + esc(text);
  }

  function registerCloudUpdates() {
    if (!db || typeof db.onUpdated !== 'function') return;
    db.onUpdated(function (payload) {
      var ids = (payload && payload.databaseIds) || [];
      var hit = false;
      for (var i = 0; i < ids.length; i++) { if (CLOUD_DB_IDS.indexOf(ids[i]) !== -1) { hit = true; break; } }
      if (!hit) return;
      scheduleRemoteRefresh(300);
    });
  }
  function scheduleRemoteRefresh(delay) {
    if (remoteTimer) clearTimeout(remoteTimer);
    remoteTimer = setTimeout(function () { remoteTimer = null; refreshFromCloud(); }, delay || 300);
  }
  function refreshFromCloud() {
    if (!db || !cloud.ready || cloud.loading) return;
    if (cloud.writing || cloud.dirty || cloud.flushTimer) { scheduleRemoteRefresh(500); return; }
    var ae = document.activeElement;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA') && viewEl && viewEl.contains(ae)) { scheduleRemoteRefresh(800); return; }
    if (modalRoot && !modalRoot.hidden) { scheduleRemoteRefresh(800); return; }
    cloud.loading = true;
    updateStorageChip();
    loadAllTables().then(function (rowsByKey) {
      cloud.loading = false;
      var res = applyCloudRows(rowsByKey);
      if (res.empty) { updateStorageChip(); return; }
      renderSidebar();
      renderCurrent();
      updateStorageChip();
    }).catch(function () {
      cloud.loading = false;
      updateStorageChip();
    });
  }

  /* 旧版本机数据（localStorage）读取与合并 */
  function readLegacyState() {
    var raw = null;
    try { raw = localStorage.getItem(LEGACY_STORAGE_KEY); } catch (e) { return null; }
    if (!raw) return null;
    try {
      var s = JSON.parse(raw);
      if (validateBackupState(s)) return null;
      return normalizeState(s);
    } catch (e) { return null; }
  }
  function clearLegacyState() {
    try { localStorage.removeItem(LEGACY_STORAGE_KEY); } catch (e) { /* ignore */ }
  }
  function mergeStateInto(extra) {
    if (!extra) return 0;
    var added = 0;
    ['jobs', 'candidates', 'requisitions', 'projects', 'jds', 'talents', 'interviewForms', 'interviewNotes', 'log'].forEach(function (key) {
      var have = {};
      (state[key] || []).forEach(function (it) { if (it && it.id) have[it.id] = true; });
      (extra[key] || []).forEach(function (it) {
        if (it && it.id && !have[it.id]) { state[key].push(it); have[it.id] = true; added++; }
      });
    });
    ['req', 'project', 'jd'].forEach(function (k) {
      var a = Number(state.counters[k]) || 0, b = Number(extra.counters && extra.counters[k]) || 0;
      state.counters[k] = Math.max(a, b);
    });
    state.candidates.sort(function (a, b) { return String(a.importedAt || '').localeCompare(String(b.importedAt || '')); });
    state.log.sort(function (a, b) { return String(a.at || '').localeCompare(String(b.at || '')); });
    return added;
  }
  function maybeOfferLegacyMerge() {
    var legacy = readLegacyState();
    if (!legacy) return;
    var dismissed = '';
    try { dismissed = localStorage.getItem(LEGACY_DISMISS_KEY) || ''; } catch (e) { dismissed = ''; }
    if (dismissed) return;
    confirmDialog({
      title: '发现本机旧版数据，是否合并到云端',
      confirmLabel: '合并到云端',
      html: '<p>这台电脑的浏览器里还保存着旧版数据：<b>' + legacy.jobs.length + '</b> 个岗位画像、<b>' + legacy.candidates.length + '</b> 份候选人记录。</p><p>云端已有数据。合并只补充云端缺少的记录，<b>不会覆盖</b>云端已有记录；合并后本机旧版数据会从浏览器移除。</p>',
      onConfirm: function () {
        var n = mergeStateInto(legacy);
        clearLegacyState();
        persist();
        resetUiAfterDataChange();
        renderSidebar();
        renderCurrent();
        toast('本机旧版数据已合并到云端（新增 ' + n + ' 条记录）', 'success');
      },
      onCancel: function () {
        try { localStorage.setItem(LEGACY_DISMISS_KEY, '1'); } catch (e) { /* ignore */ }
      }
    });
  }

  /* 简历导入「粘贴文本」未提交草稿：仅缓存待提交字段，成功入库后清除 */
  var draftTimer = null;
  function readPasteDraft() {
    if (!storageAvailable) return {};
    try {
      var raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return {};
      var d = JSON.parse(raw);
      if (!d || typeof d !== 'object') return {};
      if (d.jobId && d.jobId !== state.activeJobId) return {};
      if (d.at && (Date.now() - d.at > 48 * 3600 * 1000)) { clearPasteDraft(); return {}; }
      return d;
    } catch (e) { return {}; }
  }
  function clearPasteDraft() {
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) { /* ignore */ }
  }
  function queuePasteDraftSave() {
    if (!storageAvailable) return;
    if (draftTimer) clearTimeout(draftTimer);
    draftTimer = setTimeout(function () {
      draftTimer = null;
      var ta = qs('#paste-text');
      if (!ta) return;
      var text = String(ta.value || '');
      if (!text.trim()) { clearPasteDraft(); return; }
      var nameEl = qs('#paste-name'), chEl = qs('#paste-channel');
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({
          text: text, name: nameEl ? nameEl.value : '', channel: chEl ? chEl.value : ui.importChannel,
          jobId: state.activeJobId, at: Date.now()
        }));
      } catch (e) { /* ignore */ }
    }, 300);
  }

  function renderCloudError() {
    viewEl.innerHTML = '<section class="card"><div class="big-empty"><div class="big-empty-ico">' + ICONS.overview + '</div><b>云端数据加载失败</b><span>' + esc(cloud.error || '请检查网络后重试') + '</span><div class="big-empty-actions"><button type="button" class="btn btn-primary" data-action="cloud-retry">重新加载</button></div></div></section>';
  }

  function finishCloudBoot(res) {
    if (res.empty) {
      var legacy = readLegacyState();
      if (legacy) {
        state = legacy;
        if (!state.jobs.some(function (j) { return j.id === state.activeJobId; })) state.activeJobId = state.jobs[0].id;
        clearLegacyState();
        persist();
        toast('已把本机旧版数据迁移到云端', 'success');
      } else {
        state = freshState();
        persist();
      }
    } else {
      maybeOfferLegacyMerge();
    }
    registerCloudUpdates();
    renderAfterBoot();
    updateStorageChip();
  }

  function cloudBoot() {
    if (!db) return;
    cloud.error = '';
    cloud.loading = true;
    updateStorageChip();
    viewEl.innerHTML = '<section class="card"><div class="big-empty"><div class="big-empty-ico">' + ICONS.overview + '</div><b>正在连接云端数据…</b><span>正在从资料库数据表加载岗位画像、候选人与操作记录，请稍候。</span></div></section>';
    loadAllTables().then(function (rowsByKey) {
      cloud.error = '';
      var res = applyCloudRows(rowsByKey);
      if (res.empty) {
        /* 首次打开且云端为空：稍等再复查一次，避免多人同时打开时各自初始化一套默认岗位 */
        setTimeout(function () {
          loadAllTables().then(function (rows2) {
            cloud.loading = false;
            cloud.ready = true;
            var res2 = applyCloudRows(rows2);
            finishCloudBoot(res2);
          }).catch(function (err) {
            cloud.loading = false;
            cloud.ready = true;
            cloud.error = (err && err.message) ? String(err.message) : '请检查网络后重试';
            renderCloudError();
            updateStorageChip();
          });
        }, 1200);
        return;
      }
      cloud.loading = false;
      cloud.ready = true;
      finishCloudBoot(res);
    }).catch(function (err) {
      cloud.loading = false;
      cloud.error = (err && err.message) ? String(err.message) : '请检查网络后重试';
      renderCloudError();
      updateStorageChip();
    });
  }

  var state = freshState();
  var draftJob = null;
  var jdpState = null;
  var modalActions = [];
  var ui = {
    view: 'overview',
    profileTab: 'must',
    poolFilter: 'all', poolStage: 'all', poolSearch: '', poolSort: 'score_desc',
    drawerId: null, drawerDecision: 'pending', drawerNote: '',
    importTab: 'file',
    importState: { pending: [], lastResult: null, processing: false },
    auditReport: null,
    projectsTab: 'projects', reqFilter: 'all', projFilter: 'all',
    dashTab: 'todo', dashSearch: '',
    talentSort: 'score_desc', importChannel: '未标记', channelScope: 'all',
    interviewTab: 'forms', formId: null, aiProfileText: '', noteDraft: '', noteCandId: '',
    attach: null, attachSaved: null, attachRemoved: false,
    jdFilter: 'all', jdSearch: '',
    aiExpanded: null,
    reviewFilter: 'pending', reviewTag: 'all',
    talentTag: 'all', talentGroup: 'all', talentSearch: '',
    pendingProceed: null
  };
  var viewEl, navEl, drawerEl, drawerOverlay, modalRoot, toastRoot, backupInput, tabsEl, panelEl;
  var backupMode = 'replace';

  function activeJob() {
    var j = state.jobs.filter(function (x) { return x.id === state.activeJobId; })[0];
    return j || state.jobs[0];
  }
  function activeCandidates() {
    var id = activeJob().id;
    return state.candidates.filter(function (c) { return c.jobId === id; });
  }
  function addLog(action, target, detail) {
    state.log.push({ id: uid('log'), at: new Date().toISOString(), action: action, target: target || '—', detail: detail || '' });
    if (state.log.length > 500) state.log = state.log.slice(-500);
  }
  function jobById(id) { return state.jobs.filter(function (j) { return j.id === id; })[0] || null; }
  function candidateById(id) { return state.candidates.filter(function (c) { return c.id === id; })[0] || null; }
  function requirementById(id) { return state.requisitions.filter(function (r) { return r.id === id; })[0] || null; }
  function projectById(id) { return state.projects.filter(function (p) { return p.id === id; })[0] || null; }
  function jdById(id) { return state.jds.filter(function (j) { return j.id === id; })[0] || null; }
  function talentFor(candidateId) { return state.talents.filter(function (t) { return t.candidateId === candidateId; })[0] || null; }
  function monthStartIso() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).toISOString(); }
  function inThisMonth(iso) { return !!iso && iso >= monthStartIso(); }
  function stageIndex(c) { var i = STAGE_ORDER[c && c.stage]; return i === undefined ? 0 : i; }
  function pushStage(c, stage, note) {
    if (!STAGE_LABELS[stage] || c.stage === stage) return false;
    c.stage = stage;
    if (!Array.isArray(c.stageHistory)) c.stageHistory = [];
    c.stageHistory.push({ stage: stage, at: new Date().toISOString(), note: note || STAGE_DESC[stage] });
    return true;
  }
  function stagePill(c) {
    var st = STAGE_LABELS[c && c.stage] ? c.stage : 'imported';
    return '<span class="stage-pill sp-' + st + '">' + STAGE_LABELS[st] + '</span>';
  }
  function stageVis(c) {
    var cur = stageIndex(c);
    return '<div class="stage-cell">' + stagePill(c) + '<span class="stage-bar" aria-hidden="true">' + STAGES.map(function (s, i) {
      return '<i class="' + (i < cur ? 'done' : i === cur ? 'cur' : 'todo') + '"></i>';
    }).join('') + '</span></div>';
  }
  function stageTrail(c) {
    var cur = stageIndex(c);
    return '<ol class="stage-trail">' + STAGES.map(function (s, i) {
      var cls = i < cur ? 'done' : i === cur ? 'cur' : 'todo';
      return '<li class="st-node ' + cls + '"><span class="st-dot">' + (i < cur ? '✓' : (i + 1)) + '</span><b>' + s.label + '</b><small>' + (i === cur ? s.desc : (i < cur ? '已完成' : '待进入')) + '</small></li>';
    }).join('') + '</ol>';
  }
  function matchTagPill(tag) {
    if (!tag) return '<span class="mtag mtag-wait">未筛选</span>';
    return '<span class="mtag mtag-' + tag + '">' + (E.MATCH_TAG_LABELS[tag] || tag) + '</span>';
  }
  function skillChips(skills, max) {
    var list = (skills || []).map(function (s) { return typeof s === 'string' ? s : s.tag; }).filter(Boolean);
    if (!list.length) return '<span class="muted">未识别到技能标签</span>';
    var lim = max || list.length;
    return '<span class="skill-tags">' + list.slice(0, lim).map(function (t) { return '<span class="skill-tag">' + esc(t) + '</span>'; }).join('') +
      (list.length > lim ? '<span class="skill-more" title="' + esc(list.slice(lim).join('、')) + '">+' + (list.length - lim) + '</span>' : '') + '</span>';
  }
  function nextProjectCode() {
    state.counters.project = (Number(state.counters.project) || 0) + 1;
    return 'P' + String(new Date().getFullYear()).slice(2) + '-' + String(state.counters.project).padStart(3, '0');
  }
  function nextJdCode() {
    state.counters.jd = (Number(state.counters.jd) || 0) + 1;
    return 'JD-' + String(state.counters.jd).padStart(3, '0');
  }
  function nextReqCode() {
    state.counters.req = (Number(state.counters.req) || 0) + 1;
    var d = new Date();
    return 'REQ-' + String(d.getFullYear()).slice(2) + pad2(d.getMonth() + 1) + '-' + String(state.counters.req).padStart(3, '0');
  }
  function templateForRequisition(req) {
    var map = {}; JOB_FAMILIES.forEach(function (f) { map[f[0]] = f[2]; });
    function byId(id) { return D.TEMPLATES.filter(function (t) { return t.id === id; })[0] || D.TEMPLATES[0]; }
    if (req && req.jobFamily && req.jobFamily !== 'other' && map[req.jobFamily]) return byId(map[req.jobFamily]);
    var text = String((req && (req.title + ' ' + req.responsibilities + ' ' + req.requirements)) || '');
    if (/市场|品牌|活动|公关|媒介/.test(text)) return byId('tpl-marketing');
    if (/增长|投放|拉新|转化/.test(text)) return byId('tpl-growth');
    if (/运营|客户成功/.test(text)) return byId('tpl-operations');
    return D.TEMPLATES[0];
  }
  function depositTalent(c, job) {
    var a = c.analysis, now = new Date().toISOString();
    var ex = E.explainMatch(a, job);
    var rec = {
      id: uid('tal'), candidateId: c.id, jobId: job.id, jobName: job.name, name: c.name,
      tag: E.matchTag(a), score: a.score, conclusion: a.conclusion,
      skills: (a.extracted.skills || []).map(function (x) { return x.tag; }),
      education: a.extracted.education ? a.extracted.education.label : '',
      years: a.extracted.years, source: c.source, channel: c.channel || '未标记',
      matchReasons: ex.reasons.slice(0, 4),
      mismatches: ex.mismatches.filter(function (x) { return x.type !== 'none'; }).slice(0, 4).map(function (x) { return x.text; }),
      depositedAt: now, updatedAt: now, profileUpdatedAt: job.updatedAt
    };
    var exist = talentFor(c.id);
    if (exist) {
      rec.id = exist.id; rec.depositedAt = exist.depositedAt;
      state.talents = state.talents.map(function (t) { return t.id === exist.id ? rec : t; });
    } else {
      state.talents.push(rec);
    }
    return rec;
  }

  /* 按当前画像对单个候选人执行「AI 筛选」（规则引擎逐条盘点），并自动沉淀到人才库 */
  function screenCandidate(c, job, note) {
    job = job || jobById(c.jobId) || activeJob();
    var analysis = E.analyzeResume(c.rawText, job, { fileName: c.fileName, corrections: c.corrections });
    c.analysis = analysis; c.jobUpdatedAt = job.updatedAt;
    var tag = E.matchTag(analysis), now = new Date().toISOString();
    c.aiScreen = {
      at: now, tag: tag, label: E.MATCH_TAG_LABELS[tag], score: analysis.score, conclusion: analysis.conclusion,
      checklist: E.buildChecklist(analysis, job), profileUpdatedAt: job.updatedAt, engineVersion: E.version
    };
    if (c.stage === 'recommended' && (c.decision || 'pending') === 'pass') {
      /* 已人工确认推荐的候选人：重新盘点只更新标注，不退回复核 */
      if (!Array.isArray(c.stageHistory)) c.stageHistory = [];
      c.stageHistory.push({ stage: 'recommended', at: now, note: (note || 'AI 筛选完成') + '；人工复核已通过，保持「推荐中」' });
    } else {
      pushStage(c, 'review', note || ('AI 筛选完成：' + E.MATCH_TAG_LABELS[tag] + '（' + fmtNum(analysis.score) + ' 分），自动沉淀至人才库'));
    }
    var t = depositTalent(c, job);
    return t;
  }

  /* ---------------- 轻提示 / 弹窗 ---------------- */

  function toast(msg, type) {
    var el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    el.textContent = msg;
    toastRoot.appendChild(el);
    var ttl = type === 'error' ? 4600 : (type === 'info' ? 3600 : 2800);
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 280); }, ttl);
  }
  function openModal(opts) {
    opts = opts || {};
    modalActions = opts.actions || [];
    var acts = modalActions.map(function (a, i) {
      var kind = a.kind === 'primary' ? 'btn-primary' : a.kind === 'danger' ? 'btn-danger' : 'btn-ghost';
      return '<button type="button" class="btn ' + kind + '" data-modal-action="' + i + '">' + esc(a.label) + '</button>';
    }).join('');
    modalRoot.innerHTML =
      '<div class="modal-backdrop" data-modal-close></div>' +
      '<div class="modal ' + (opts.size === 'lg' ? 'modal-lg' : '') + (opts.size === 'sm-lite' ? ' modal-sm-lite' : '') + '" role="dialog" aria-modal="true">' +
      '<div class="modal-head"><h3>' + esc(opts.title || '') + '</h3><button type="button" class="icon-btn" data-modal-close aria-label="关闭">×</button></div>' +
      '<div class="modal-body">' + (opts.body || '') + '</div>' +
      (acts ? '<div class="modal-foot">' + acts + '</div>' : '') +
      '</div>';
    modalRoot.hidden = false;
    document.body.classList.add('no-scroll');
  }
  function closeModal() {
    modalRoot.hidden = true; modalRoot.innerHTML = ''; modalActions = [];
    if (!ui.drawerId) document.body.classList.remove('no-scroll');
  }
  function confirmDialog(opts) {
    openModal({
      title: opts.title || '请确认',
      body: '<div class="confirm-text">' + (opts.html || '') + '</div>',
      actions: [
        { label: opts.cancelLabel || '取消', kind: 'ghost', onClick: function () { ui.pendingProceed = null; if (opts.onCancel) opts.onCancel(); } },
        { label: opts.confirmLabel || '确认', kind: opts.danger ? 'danger' : 'primary', onClick: function () { if (opts.onConfirm) opts.onConfirm(); } }
      ]
    });
  }
  function showTextModal(title, text) {
    openModal({
      title: title,
      size: 'lg',
      body: '<textarea class="textarea mono" id="text-modal-area" rows="15" readonly>' + esc(text) + '</textarea>' +
        '<p class="field-hint">已为你选中全文，可直接 Ctrl+C / ⌘C 复制。</p>',
      actions: [
        { label: '关闭', kind: 'ghost' },
        {
          label: '再次复制', kind: 'primary', keepOpen: true, onClick: function () {
            copyText(text).then(function (ok) {
              if (ok) toast('已复制到剪贴板', 'success');
              else { var ta = qs('#text-modal-area'); if (ta) { ta.focus(); ta.select(); } }
            });
          }
        }
      ]
    });
    setTimeout(function () { var ta = qs('#text-modal-area'); if (ta) { ta.focus(); ta.select(); } }, 30);
  }

  /* ---------------- 岗位画像草稿 ---------------- */

  function stripJobForCompare(j) {
    var c = clone(j);
    delete c.createdAt; delete c.updatedAt;
    c.name = String(c.name || '').trim(); c.dept = String(c.dept || '').trim();
    c.manager = String(c.manager || '').trim(); c.level = String(c.level || '').trim();
    c.gates = c.gates || {};
    c.gates.education = c.gates.education || '';
    c.gates.minYears = Number(c.gates.minYears) || 0;
    c.gates.mustMin = Number(c.gates.mustMin) || 0;
    c.thresholds = E.normalizeThresholds(c.thresholds);
    E.LAYER_IDS.forEach(function (id) {
      c.layerWeights[id] = Number(c.layerWeights[id]) || 0;
      c.keywords[id] = (c.keywords[id] || []).map(function (k) {
        return { text: String(k.text == null ? '' : k.text), synonyms: (k.synonyms || []).slice(), weight: Number(k.weight) || 3 };
      });
    });
    c.exclude = (c.exclude || []).map(function (x) { return String(x || ''); });
    return c;
  }
  function isProfileDirty() {
    if (!draftJob) return false;
    try { return JSON.stringify(stripJobForCompare(draftJob)) !== JSON.stringify(stripJobForCompare(activeJob())); }
    catch (e) { return false; }
  }
  function sanitizeJobDraft(src) {
    var j = clone(src);
    j.name = String(j.name || '').trim();
    j.dept = String(j.dept || '').trim();
    j.manager = String(j.manager || '').trim();
    j.level = String(j.level || '').trim();
    j.gates = j.gates || {};
    j.gates.education = E.EDU_OPTIONS.indexOf(j.gates.education) >= 0 ? j.gates.education : '';
    var my = Number(j.gates.minYears); j.gates.minYears = (isFinite(my) && my > 0) ? Math.min(45, Math.round(my)) : 0;
    var mm = Number(j.gates.mustMin); j.gates.mustMin = (isFinite(mm) && mm > 0) ? Math.round(mm) : 0;
    j.thresholds = E.normalizeThresholds(j.thresholds);
    E.LAYER_IDS.forEach(function (id) {
      var w = Number(j.layerWeights[id]); j.layerWeights[id] = (isFinite(w) && w > 0) ? w : 0;
      var cleaned = [], seen = {};
      (j.keywords[id] || []).forEach(function (k) {
        if (!k) return;
        var text = String(k.text == null ? '' : k.text).trim();
        if (!text) return;
        var key = text.toLowerCase();
        if (seen[key]) return;
        seen[key] = true;
        var syn = [], synSeen = {};
        (k.synonyms || []).forEach(function (s) {
          s = String(s || '').trim(); if (!s) return;
          var sk = s.toLowerCase(); if (synSeen[sk]) return; synSeen[sk] = true; syn.push(s);
        });
        var w2 = Math.round(Number(k.weight)); if (!isFinite(w2) || w2 < 1) w2 = 3; if (w2 > 5) w2 = 5;
        cleaned.push({ text: text, synonyms: syn, weight: w2 });
      });
      j.keywords[id] = cleaned;
    });
    j.exclude = (j.exclude || []).map(function (x) { return String(x == null ? '' : x).trim(); }).filter(Boolean);
    return j;
  }
  function showProfileErrors(errors) {
    var box = qs('#profile-errors'); if (!box) return;
    box.hidden = false;
    box.innerHTML = '<div class="err-title">保存前请先修正</div><ul>' + errors.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>';
    try { box.scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignore */ }
  }
  function saveProfile() {
    if (!draftJob) return false;
    var clean = sanitizeJobDraft(draftJob);
    var v = E.validateJob(clean);
    if (v.errors.length) { showProfileErrors(v.errors); toast(v.errors[0], 'error'); return false; }
    var orig = activeJob();
    var now = new Date().toISOString();
    var job = clone(clean);
    job.id = orig.id; job.templateId = orig.templateId; job.createdAt = orig.createdAt || now; job.updatedAt = now;
    state.jobs = state.jobs.map(function (j) { return j.id === job.id ? job : j; });
    draftJob = clone(job);
    addLog('更新岗位画像', job.name, '关键词 ' + countKeywords(job) + ' 个；通过线 ' + job.thresholds.pass + '；复核线 ' + job.thresholds.review);
    persist();
    renderSidebar();
    renderProfile();
    var stale = activeCandidates().filter(function (c) { return c.jobUpdatedAt !== job.updatedAt; }).length;
    if (stale > 0) toast('画像已保存。已有 ' + stale + ' 份候选人的结果基于旧版画像，可到候选人池点击「重新评分」。', 'info');
    else toast('岗位画像已保存', 'success');
    return true;
  }
  function openUnsavedModal() {
    openModal({
      title: '岗位画像有未保存的修改',
      body: '<div class="confirm-text"><p>离开本页前要先保存吗？未保存的修改将会丢失。</p></div>',
      actions: [
        { label: '留在本页', kind: 'ghost', onClick: function () { ui.pendingProceed = null; } },
        {
          label: '放弃修改', kind: 'ghost', onClick: function () {
            var p = ui.pendingProceed; ui.pendingProceed = null; draftJob = null;
            if (p) p();
          }
        },
        {
          label: '保存并继续', kind: 'primary', onClick: function () {
            var p = ui.pendingProceed; ui.pendingProceed = null;
            if (p && saveProfile()) p();
          }
        }
      ]
    });
  }
  function guardProceed(proceed) {
    if (ui.view === 'profile' && isProfileDirty()) { ui.pendingProceed = proceed; openUnsavedModal(); }
    else proceed();
  }

  /* ---------------- 视图切换与侧边栏 ---------------- */

  function renderSidebar() {
    var cands = activeCandidates();
    var queued = cands.filter(function (c) { return c.stage === 'queued'; }).length;
    var reviewPending = cands.filter(function (c) { return c.stage === 'review' && (c.decision || 'pending') === 'pending'; }).length;
    var activeProjects = state.projects.filter(function (p) { return p.status === 'active'; }).length;
    var draftJds = state.jds.filter(function (j) { return j.status === 'draft'; }).length;
    var items = [
      ['overview', '工作台', ''],
      ['projects', '招聘项目', activeProjects ? String(activeProjects) : ''],
      ['jd', 'JD 管理', draftJds ? '<i class="nav-dot" title="' + draftJds + ' 份 JD 草稿待发布"></i>' : ''],
      ['pool', '简历资源池', cands.length ? String(cands.length) : ''],
      ['ai', 'AI 筛选中心', queued ? String(queued) : ''],
      ['review', '人工复核', reviewPending ? String(reviewPending) : ''],
      ['interview', '面试评价', state.interviewForms.length ? String(state.interviewForms.length) : ''],
      ['talent', '人才库', state.talents.length ? String(state.talents.length) : ''],
      ['profile', '人才画像', ''],
      ['import', '简历导入', ''],
      ['channels', '渠道分析', ''],
      ['audit', '抽检审计', ''],
      ['about', '系统说明', '']
    ];
    navEl.innerHTML = items.map(function (it) {
      return '<button type="button" class="nav-item' + (ui.view === it[0] ? ' active' : '') + '" data-nav="' + it[0] + '">' +
        '<span class="nav-ico">' + ICONS[it[0]] + '</span><span class="nav-text">' + it[1] + '</span>' +
        (it[2] && String(it[2]).charAt(0) === '<' ? it[2] : (it[2] ? '<span class="nav-badge">' + it[2] + '</span>' : '')) + '</button>';
    }).join('');
    updateStorageChip();
  }
  function renderCurrent() {
    var map = {
      overview: renderOverview, projects: renderProjects, jd: renderJd, pool: renderPool, ai: renderAi,
      review: renderReview, interview: renderInterview, talent: renderTalent, profile: renderProfile, 'import': renderImport,
      channels: renderChannels, audit: renderAudit, about: renderAbout
    };
    if (!map[ui.view]) ui.view = 'overview';
    map[ui.view]();
  }
  function tryNavigate(viewName) {
    if (VIEW_NAMES.indexOf(viewName) === -1 || viewName === ui.view) return;
    guardProceed(function () { switchViewDirect(viewName); });
  }
  function switchViewDirect(viewName) {
    if (viewName !== 'profile') draftJob = null;
    ui.view = viewName;
    closeDrawer();
    renderSidebar();
    renderCurrent();
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
  }
  function switchJob(id) {
    if (id === state.activeJobId) return;
    state.activeJobId = id; draftJob = null;
    ui.profileTab = 'must'; ui.poolFilter = 'all'; ui.poolStage = 'all'; ui.poolSearch = ''; ui.poolSort = 'score_desc';
    ui.reviewFilter = 'pending'; ui.reviewTag = 'all'; ui.aiExpanded = null;
    ui.talentSort = 'score_desc'; ui.formId = null;
    ui.importState.lastResult = null;
    closeDrawer();
    persist(); renderSidebar(); renderCurrent();
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
  }
  function pageHead(eyebrow, title, sub, actions) {
    return '<header class="page-head"><div class="page-head-main"><div class="eyebrow">' + esc(eyebrow) + '</div><h1>' + esc(title) + '</h1>' +
      (sub ? '<p class="page-sub">' + sub + '</p>' : '') + '</div>' +
      (actions ? '<div class="page-actions">' + actions + '</div>' : '') + '</header>';
  }
  function gateChips(job) {
    var g = job.gates || {}, chips = [];
    chips.push('<span class="chip">' + (g.education ? '学历 ' + esc(g.education) + ' 及以上' : '学历不限') + '</span>');
    chips.push('<span class="chip">' + (Number(g.minYears) > 0 ? '工作年限 ≥ ' + esc(Number(g.minYears)) + ' 年' : '年限不限') + '</span>');
    var mustKws = (job.keywords.must || []).filter(function (k) { return k && String(k.text || '').trim(); });
    if (mustKws.length) {
      var mh = Number(g.mustMin) || 0;
      chips.push('<span class="chip' + (mh > 0 && mh < mustKws.length ? ' amber' : '') + '">' + (mh > 0 ? '必备技能 ≥ ' + Math.min(mh, mustKws.length) + '/' + mustKws.length + ' 项' : '必备技能 ' + mustKws.length + ' 项全部命中') + '</span>');
    } else {
      chips.push('<span class="chip warn">必备技能未配置</span>');
    }
    return chips.join('');
  }

  /* ---------------- 视图一：工作台 ---------------- */

  function last7Days() {
    var out = [];
    for (var i = 6; i >= 0; i--) {
      var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
      var next = new Date(d); next.setDate(d.getDate() + 1);
      out.push({ from: d.toISOString(), to: next.toISOString(), label: (d.getMonth() + 1) + '/' + d.getDate(), start: d.getTime() });
    }
    return out;
  }
  function projectStats(p) {
    var job = jobById(p.jobId);
    var list = job ? state.candidates.filter(function (c) { return c.jobId === job.id; }) : [];
    var recommended = list.filter(function (c) { return c.stage === 'recommended'; }).length;
    var reviewPending = list.filter(function (c) { return c.stage === 'review' && (c.decision || 'pending') === 'pending'; }).length;
    var screened = list.filter(function (c) { return !!c.aiScreen; }).length;
    return { total: list.length, recommended: recommended, reviewPending: reviewPending, screened: screened, progress: p.headcount ? Math.min(100, Math.round(recommended / p.headcount * 100)) : 0 };
  }
  function ckIcon(status) {
    return status === 'ok' ? '✓' : status === 'fail' ? '✗' : status === 'warn' ? '!' : '·';
  }
  function checklistHtml(list, compact) {
    return '<div class="ck-grid' + (compact ? ' compact' : '') + '">' + (list || []).map(function (it) {
      return '<div class="ck-item ck-' + it.status + '" title="' + esc(it.detail) + '"><span class="ck-ico">' + ckIcon(it.status) + '</span><b class="ck-label">' + esc(it.label) + '</b>' + (compact ? '' : '<span class="ck-detail">' + esc(it.detail) + '</span>') + '</div>';
    }).join('') + '</div>';
  }

  /* ---------- 工作台数据看板：图标与图表辅助 ---------- */
  var DASH_ICONS = {
    posts: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7.2" width="18" height="13" rx="2.4"/><path d="M8.5 7V5.2A1.2 1.2 0 0 1 9.7 4h4.6a1.2 1.2 0 0 1 1.2 1.2V7"/><path d="M3 12.6h18"/></svg>',
    pool: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 3.5h7.6l4.4 4.4v11.6a1 1 0 0 1-1 1H6.5a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z"/><path d="M14 3.5V8h4.4"/><path d="M9 12.4h6M9 15.6h4.4"/></svg>',
    review: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3.4"/><path d="M8.2 12.4l2.6 2.6 5-5.2"/></svg>',
    rec: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.6l2.5 5.1 5.6.8-4 4 .9 5.6-5-2.6-5 2.6.9-5.6-4-4 5.6-.8L12 3.6z"/></svg>',
    talent: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3.5 19c.4-3 2.7-4.8 5.5-4.8 1 0 1.9.2 2.7.6"/><path d="M15 17.5l2 2 4-4.4"/></svg>',
    today: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="2.6"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    jd: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 3.5h7.6l4.4 4.4v11.6a1 1 0 0 1-1 1H6.5a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z"/><path d="M14 3.5V8h4.4"/><path d="M9 12.2h6M9 15.4h6"/></svg>',
    funnel: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16l-6 7v6l-4 2v-8L4 5z"/></svg>',
    trend: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17l5-6 4 3 7-8"/><path d="M15 6h5v5"/></svg>',
    todo: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 6.5h14M5 12h14M5 17.5h9"/><circle cx="19" cy="17.5" r="1.4" fill="currentColor" stroke="none"/></svg>'
  };
  var DASH_HERO_ART = '<svg viewBox="0 0 240 160" width="212" height="141" fill="none" aria-hidden="true">' +
    '<defs><linearGradient id="dbHeroA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8FBED2"/><stop offset="1" stop-color="#2F6C8C"/></linearGradient>' +
    '<linearGradient id="dbHeroB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F3D9A8"/><stop offset="1" stop-color="#D99B4A"/></linearGradient></defs>' +
    '<circle cx="126" cy="82" r="70" fill="#FFFFFF" opacity=".55"/>' +
    '<rect x="40" y="34" width="112" height="96" rx="14" fill="#FFFFFF" stroke="#D8E1E6"/>' +
    '<rect x="54" y="50" width="30" height="30" rx="9" fill="url(#dbHeroA)"/>' +
    '<circle cx="69" cy="61" r="5" fill="#FFFFFF" opacity=".92"/><path d="M60 74c1.5-4 5-6 9-6s7.5 2 9 6" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>' +
    '<rect x="94" y="52" width="44" height="6" rx="3" fill="#C9D6DC"/><rect x="94" y="64" width="30" height="5" rx="2.5" fill="#DCE6EA"/>' +
    '<rect x="54" y="92" width="84" height="5" rx="2.5" fill="#E3EBEE"/><rect x="54" y="103" width="64" height="5" rx="2.5" fill="#E3EBEE"/>' +
    '<rect x="54" y="114" width="40" height="5" rx="2.5" fill="#E3EBEE"/>' +
    '<g transform="translate(150 76)"><rect x="0" y="0" width="60" height="46" rx="11" fill="url(#dbHeroB)"/><path d="M15 23l9 9 19-20" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>' +
    '<g transform="translate(24 102)"><circle cx="18" cy="18" r="18" fill="#FFFFFF" stroke="#D8E1E6"/><path d="M18 9v18M9 18h18" stroke="#4F8E7A" stroke-width="3.4" stroke-linecap="round"/></g>' +
    '<g transform="translate(180 20)"><circle cx="10" cy="10" r="10" fill="#E9F0F4"/><circle cx="10" cy="10" r="4" fill="#7FB3C9"/></g>' +
    '</svg>';

  function dashDelta(cur, prev) {
    if (!prev && !cur) return { cls: 'flat', text: '较上周 持平' };
    if (!prev) return { cls: 'up', text: '本周新增 ' + cur };
    if (!cur) return { cls: 'down', text: '较上周 -100%' };
    var p = Math.round((cur - prev) / prev * 100);
    if (p === 0) return { cls: 'flat', text: '较上周 持平' };
    return { cls: p > 0 ? 'up' : 'down', text: '较上周 ' + (p > 0 ? '+' : '') + p + '%' };
  }
  function dashSpark(values, toneCls) {
    var w = 92, h = 30, pad = 4, n = values.length;
    var max = Math.max.apply(null, values.concat([1]));
    var pts = values.map(function (v, i) {
      var x = pad + (w - pad * 2) * (n <= 1 ? 0.5 : i / (n - 1));
      var y = h - pad - (h - pad * 2) * (v / max);
      return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
    });
    var line = pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' ');
    var area = 'M' + pts[0][0] + ',' + (h - pad) + ' L' + pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' L') + ' L' + pts[pts.length - 1][0] + ',' + (h - pad) + ' Z';
    var last = pts[pts.length - 1];
    return '<svg class="db-spark ' + toneCls + '" viewBox="0 0 ' + w + ' ' + h + '" width="92" height="30" aria-hidden="true">' +
      '<path d="' + area + '" fill="currentColor" opacity="0.12"></path>' +
      '<polyline points="' + line + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></polyline>' +
      '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="2.6" fill="currentColor"></circle></svg>';
  }

  function renderOverview() {
    /* 工作台始终以数据看板呈现（无数据时展示零值与顶部引导条） */
    viewEl.innerHTML = buildDashboard();
  }

  /* 工作台数据看板：一屏看清岗位、简历流转、漏斗、趋势、JD、项目、待办与人才库 */
  function buildDashboard() {
    var now = new Date(), hour = now.getHours();
    var greet = hour < 6 ? '夜深了' : hour < 12 ? '上午好' : hour < 18 ? '下午好' : '晚上好';
    var userName = (state.meta && state.meta.userName) || '招聘负责人';
    var dateStr = now.getFullYear() + ' 年 ' + (now.getMonth() + 1) + ' 月 ' + now.getDate() + ' 日';

    var all = state.candidates, n = all.length;
    var stageCounts = { imported: 0, queued: 0, review: 0, recommended: 0 };
    all.forEach(function (c) { stageCounts[STAGE_LABELS[c.stage] ? c.stage : 'imported']++; });
    var screenedList = all.filter(function (c) { return !!c.aiScreen; });
    var screenedN = screenedList.length;
    var reachedReview = all.filter(function (c) { return stageIndex(c) >= 2; }).length;
    var reviewPending = all.filter(function (c) { return c.stage === 'review' && (c.decision || 'pending') === 'pending'; }).length;
    var manualReview = screenedList.filter(function (c) { return c.aiScreen.tag === 'manual'; }).length;
    var activeProjects = state.projects.filter(function (p) { return p.status === 'active'; });
    var activeHead = activeProjects.reduce(function (s, p) { return s + (Number(p.headcount) || 0); }, 0);
    var pendingProcess = stageCounts.imported + stageCounts.queued;
    var talentsAll = state.talents, talentTotal = talentsAll.length;
    var talentsThisMonth = talentsAll.filter(function (t) { return inThisMonth(t.depositedAt); }).length;
    var monthNew = all.filter(function (c) { return inThisMonth(c.importedAt); }).length;
    var sampleCount = all.filter(function (c) { return c.source === 'sample'; }).length;
    var pct = function (x, base) { var b = base || n; return b ? Math.round(x / b * 100) + '%' : '0%'; };
    var formsAll = state.interviewForms || [];
    var isEmpty = !n && !state.projects.length && !state.requisitions.length && !state.jds.length;

    /* 时间窗：近 7 天 + 前 7 天 + 今日 */
    var days = last7Days();
    var todayD = new Date(); todayD.setHours(0, 0, 0, 0);
    var todayRange = { from: todayD.toISOString(), to: new Date(todayD.getTime() + 864e5).toISOString() };
    var prev7 = { from: new Date(days[0].start - 7 * 864e5).toISOString(), to: days[0].from };
    var between = function (iso, r) { return !!iso && iso >= r.from && iso < r.to; };
    var countRange = function (list, pick, r) { return list.filter(function (x) { return between(pick(x), r); }).length; };
    var todayForms = countRange(formsAll, function (f) { return f.createdAt; }, todayRange);

    var impDaily = days.map(function (d) { return countRange(all, function (c) { return c.importedAt; }, d); });
    var scrDaily = days.map(function (d) { return countRange(screenedList, function (c) { return c.aiScreen.at; }, d); });
    var reviewDaily = days.map(function (d) {
      return all.filter(function (c) {
        var hist = c.stageHistory || [];
        return hist.some(function (h) { return (h.stage === 'review' || h.stage === 'recommended') && h.at < d.to; }) || (stageIndex(c) >= 2 && !hist.length);
      }).length;
    });
    var recDaily = days.map(function (d) {
      return all.filter(function (c) { return (c.stageHistory || []).some(function (h) { return h.stage === 'recommended' && h.at < d.to; }); }).length;
    });
    var talentDaily = days.map(function (d) { return talentsAll.filter(function (t) { return t.depositedAt < d.to; }).length; });
    var projDaily = days.map(function (d) { return state.projects.filter(function (p) { return p.createdAt < d.to && p.status !== 'done'; }).length; });

    var imp7 = impDaily.reduce(function (s, v) { return s + v; }, 0);
    var impPrev = countRange(all, function (c) { return c.importedAt; }, prev7);
    var scr7 = scrDaily.reduce(function (s, v) { return s + v; }, 0);
    var scrPrev = countRange(screenedList, function (c) { return c.aiScreen.at; }, prev7);
    var proj7 = countRange(state.projects, function (p) { return p.createdAt; }, { from: days[0].from, to: days[6].to });
    var projPrev = countRange(state.projects, function (p) { return p.createdAt; }, prev7);
    var tal7 = countRange(talentsAll, function (t) { return t.depositedAt; }, { from: days[0].from, to: days[6].to });
    var talPrev = countRange(talentsAll, function (t) { return t.depositedAt; }, prev7);

    var todayNew = countRange(all, function (c) { return c.importedAt; }, todayRange);
    var todayScreened = countRange(screenedList, function (c) { return c.aiScreen.at; }, todayRange);
    var todayDecided = countRange(all, function (c) { return c.decisionAt; }, todayRange);
    var deltaImp = dashDelta(imp7, impPrev);

    /* 一、五张 KPI 卡 */
    var kpis = [
      { key: 'posts', tone: 'blue', label: '进行中岗位', value: activeProjects.length, note: '需求合计 ' + activeHead + ' 人', delta: dashDelta(proj7, projPrev), spark: dashSpark(projDaily, 'tone-blue') },
      { key: 'pool', tone: 'cyan', label: '待处理简历', value: pendingProcess, note: '已导入 ' + stageCounts.imported + ' · 待筛选 ' + stageCounts.queued, delta: deltaImp, spark: dashSpark(impDaily, 'tone-cyan') },
      { key: 'review', tone: 'amber', label: '待人工复核', value: reviewPending, note: '其中待人工复筛 ' + manualReview + ' 份', delta: dashDelta(scr7, scrPrev), spark: dashSpark(reviewDaily, 'tone-amber') },
      { key: 'rec', tone: 'green', label: '推荐中', value: stageCounts.recommended, note: '占在库 ' + pct(stageCounts.recommended), delta: dashDelta(recDaily[6], recDaily[0]), spark: dashSpark(recDaily, 'tone-green') },
      { key: 'talent', tone: 'violet', label: '人才沉淀', value: talentTotal, note: '本月新增 ' + talentsThisMonth + ' 人', delta: dashDelta(tal7, talPrev), spark: dashSpark(talentDaily, 'tone-violet') }
    ];
    var kpiHtml = kpis.map(function (k) {
      return '<article class="card db-kpi db-tone-' + k.tone + '" data-kpi="' + k.key + '">' +
        '<div class="db-kpi-top"><span class="db-kpi-ico">' + DASH_ICONS[k.key] + '</span><span class="db-kpi-label">' + k.label + '</span><span class="db-kpi-dots" aria-hidden="true">···</span></div>' +
        '<div class="db-kpi-main"><b class="db-kpi-value">' + k.value + '</b><span class="db-kpi-delta ' + k.delta.cls + '">' + esc(k.delta.text) + '</span></div>' +
        '<div class="db-kpi-foot"><span class="db-kpi-note">' + k.note + '</span>' + k.spark + '</div>' +
        '</article>';
    }).join('');

    /* 二、招聘漏斗 */
    var funnelSteps = [
      { label: '简历入库', count: n },
      { label: '进入筛选', count: all.filter(function (c) { return stageIndex(c) >= 1; }).length },
      { label: 'AI 已盘点', count: screenedN },
      { label: '进入人工复核', count: reachedReview },
      { label: '推荐中', count: stageCounts.recommended }
    ];
    var funnelColors = ['#2F6C8C', '#3B7E85', '#4F8E7A', '#C08336', '#6B5B8A'];
    var funnelWidths = [100, 86, 72, 58, 44];
    var funnelLayers = funnelSteps.map(function (s, i) {
      return '<div class="db-funnel-layer" style="width:' + funnelWidths[i] + '%;background:' + funnelColors[i] + '" title="' + s.label + '：' + s.count + ' 份"><span>' + s.count + '</span></div>';
    }).join('');
    var funnelRows = funnelSteps.map(function (s, i) {
      var p = n ? Math.round(s.count / n * 100) : 0;
      return '<div class="db-funnel-row"><span class="db-fl-name"><i class="db-fl-dot" style="background:' + funnelColors[i] + '"></i>' + s.label + '</span>' +
        '<span class="db-fl-track"><i style="width:' + Math.max(s.count ? 4 : 0, p) + '%;background:' + funnelColors[i] + '"></i></span>' +
        '<b>' + s.count + '</b><em>' + p + '%</em></div>';
    }).join('');

    /* 三、7 天趋势折线图 */
    var W = 560, H = 208, PL = 34, PR = 16, PT = 16, PB = 30;
    var maxV = Math.max.apply(null, impDaily.concat(scrDaily).concat([1]));
    var niceMax = maxV <= 4 ? 4 : (maxV <= 8 ? 8 : Math.ceil(maxV / 5) * 5);
    var xAt = function (i) { return PL + (W - PL - PR) * (i / (days.length - 1)); };
    var yAt = function (v) { return PT + (H - PT - PB) * (1 - v / niceMax); };
    var round1p = function (v) { return Math.round(v * 10) / 10; };
    var impPts = impDaily.map(function (v, i) { return [round1p(xAt(i)), round1p(yAt(v))]; });
    var scrPts = scrDaily.map(function (v, i) { return [round1p(xAt(i)), round1p(yAt(v))]; });
    var toLine = function (pts) { return pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' '); };
    var baseY = yAt(0);
    var areaD = 'M' + impPts[0][0] + ',' + baseY + ' L' + impPts.map(function (p) { return p[0] + ',' + p[1]; }).join(' L') + ' L' + impPts[impPts.length - 1][0] + ',' + baseY + ' Z';
    var gridLines = [0, 0.5, 1].map(function (f) {
      var y = round1p(yAt(niceMax * f));
      return '<line x1="' + PL + '" y1="' + y + '" x2="' + (W - PR) + '" y2="' + y + '" stroke="currentColor" stroke-opacity=".14" stroke-dasharray="3 4"></line>' +
        '<text x="' + (PL - 8) + '" y="' + (y + 4) + '" text-anchor="end" class="db-trend-axis">' + Math.round(niceMax * f) + '</text>';
    }).join('');
    var xLabels = days.map(function (d, i) { return '<text x="' + round1p(xAt(i)) + '" y="' + (H - 8) + '" text-anchor="middle" class="db-trend-axis">' + d.label + '</text>'; }).join('');
    var trendDots = function (pts, color, vals, name) {
      return pts.map(function (p, i) {
        return '<circle class="db-trend-pt" cx="' + p[0] + '" cy="' + p[1] + '" r="3.4" fill="' + color + '" stroke="#FFFDF8" stroke-width="1.5"><title>' + days[i].label + ' ' + name + ' ' + vals[i] + '</title></circle>';
      }).join('');
    };
    var trendSvg = '<svg class="db-trend-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="近 7 天简历导入与 AI 筛选用量趋势">' +
      '<defs><linearGradient id="dbImpFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2F6C8C" stop-opacity=".22"></stop><stop offset="1" stop-color="#2F6C8C" stop-opacity="0"></stop></linearGradient></defs>' +
      gridLines + xLabels +
      '<path d="' + areaD + '" fill="url(#dbImpFill)"></path>' +
      '<polyline class="db-line-imp" points="' + toLine(impPts) + '" fill="none" stroke="#2F6C8C" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"></polyline>' +
      '<polyline class="db-line-scr" points="' + toLine(scrPts) + '" fill="none" stroke="#4F8E7A" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="6 5"></polyline>' +
      trendDots(impPts, '#2F6C8C', impDaily, '简历导入') + trendDots(scrPts, '#4F8E7A', scrDaily, 'AI 筛选') +
      '</svg>';

    /* 四、JD 管理 */
    var jdCounts = { draft: 0, published: 0, closed: 0 };
    state.jds.forEach(function (j) { if (jdCounts[j.status] !== undefined) jdCounts[j.status]++; });

    /* 五、最近招聘项目 */
    var projSorted = state.projects.slice().sort(function (a, b) {
      var sa = a.status === 'active' ? 0 : 1, sb = b.status === 'active' ? 0 : 1;
      if (sa !== sb) return sa - sb;
      return new Date(b.createdAt) - new Date(a.createdAt);
    }).slice(0, 3);
    var projHtml = projSorted.length ? '<div class="db-proj-list">' + projSorted.map(function (p) {
      var st = projectStats(p);
      var ageDays = Math.max(0, Math.floor((Date.now() - new Date(p.createdAt).getTime()) / 864e5));
      var statusText = p.status === 'active' ? '在招 ' + ageDays + ' 天' : (p.status === 'paused' ? '已暂停' : '已完成');
      var tone = p.status === 'active' ? 'pill-pass' : p.status === 'paused' ? 'pill-review' : 'pill-neutral';
      return '<button type="button" class="db-proj-item" data-action="goto-project-card" data-id="' + esc(p.id) + '" title="查看项目 ' + esc(p.code) + '">' +
        '<span class="db-proj-ico">' + esc(String(p.name || '岗').charAt(0)) + '</span>' +
        '<span class="db-proj-main"><b>' + esc(p.name) + '</b><small>' + esc(statusText + ' · 需求 ' + p.headcount + ' 人 · 推荐 ' + st.recommended + ' 人 · 在库 ' + st.total + ' 份') + '</small></span>' +
        '<span class="pill ' + tone + '">' + PROJECT_STATUS[p.status] + '</span>' +
        '</button>';
    }).join('') + '</div>' : emptyNote('还没有招聘项目', '提报需求并一键转为招聘项目后，这里会显示每个项目的在招进度。') +
      '<button type="button" class="btn btn-ghost btn-sm block" data-action="new-requisition">+ 提报招聘需求</button>';

    /* 六、待办与动态 */
    var submittedReqs = state.requisitions.filter(function (r) { return r.status === 'submitted'; }).length;
    var draftJds = state.jds.filter(function (j) { return j.status === 'draft'; }).length;
    var todos = [];
    if (reviewPending > 0) todos.push({ label: '待人工复核', text: reviewPending + ' 份简历已完成 AI 盘点，等待确认推荐或淘汰', attr: 'data-goto="review"', tone: 'amber' });
    if (stageCounts.queued > 0) todos.push({ label: '待 AI 筛选', text: stageCounts.queued + ' 份简历已在筛选队列，等待逐条盘点', attr: 'data-goto="ai"', tone: 'blue' });
    if (stageCounts.imported > 0) todos.push({ label: '已导入未送筛', text: stageCounts.imported + ' 份简历已解析打标，尚未加入待筛选队列', attr: 'data-action="queue-all"', tone: 'cyan' });
    if (draftJds > 0) todos.push({ label: 'JD 草稿待发布', text: draftJds + ' 份 JD 仍为草稿，检查完整度后即可发布', attr: 'data-goto="jd"', tone: 'violet' });
    if (submittedReqs > 0) todos.push({ label: '需求待转项目', text: submittedReqs + ' 份招聘需求尚未转为招聘项目', attr: 'data-goto="projects"', tone: 'green' });
    var todoHtml = todos.length ? '<div class="db-todo-list">' + todos.map(function (t) {
      return '<div class="db-todo-row"><i class="db-todo-dot db-tone-' + t.tone + '"></i><div class="db-todo-main"><b>' + t.label + '</b><span>' + t.text + '</span></div><button type="button" class="link-btn" ' + t.attr + '>去处理</button></div>';
    }).join('') + '</div>' : emptyNote('待办清空了', '没有待复核、待筛选或待发布的事项。导入新简历后会在这里提醒。');
    var logHtml = '<div class="db-log-list">' + state.log.slice(-6).reverse().map(function (l) {
      return '<div class="db-log-row"><i class="db-log-dot"></i><div class="db-log-main"><b>' + esc(l.action) + '</b><span>' + esc(l.target) + '</span></div><time>' + fmtShort(l.at) + '</time></div>';
    }).join('') + '</div>';
    var dashTab = ui.dashTab === 'log' ? 'log' : 'todo';
    var segHtml = '<div class="db-seg">' +
      '<button type="button" class="db-seg-btn' + (dashTab === 'todo' ? ' active' : '') + '" data-dash-tab="todo">待办 <em>' + todos.length + '</em></button>' +
      '<button type="button" class="db-seg-btn' + (dashTab === 'log' ? ' active' : '') + '" data-dash-tab="log">最近动态</button>' +
      '</div>';

    /* 七、人才库头像 */
    var avatarTones = { exact: 'green', high: 'teal', partial: 'amber', low: 'brown', none: 'red', manual: 'violet' };
    var topTalents = talentsAll.slice().sort(function (a, b) { return new Date(b.depositedAt) - new Date(a.depositedAt); }).slice(0, 6);
    var avatars = topTalents.map(function (t) {
      return '<span class="db-avatar db-av-' + (avatarTones[t.tag] || 'violet') + '" title="' + esc(t.name + ' · ' + (E.MATCH_TAG_LABELS[t.tag] || '')) + '">' + esc(String(t.name || '?').charAt(0)) + '</span>';
    }).join('') + (talentTotal > 6 ? '<span class="db-avatar db-avatar-more">+' + (talentTotal - 6) + '</span>' : '');

    /* 顶栏：全局搜索 + 待办提醒 + 当前使用者 */
    var bellSvg = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 9.5a5.5 5.5 0 0 1 11 0c0 4 1.6 5.2 2.2 5.8H4.3c.6-.6 2.2-1.8 2.2-5.8z"/><path d="M9.8 18.2a2.3 2.3 0 0 0 4.4 0"/></svg>';
    var topbar = '<header class="db-topbar">' +
      '<div class="db-search">' +
      '<svg class="db-search-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.2 4.2"/></svg>' +
      '<input class="db-search-input" id="dash-search" type="text" placeholder="搜索岗位、候选人、简历、JD…" autocomplete="off" aria-label="全局搜索" value="' + esc(ui.dashSearch || '') + '">' +
      '<kbd class="db-search-kbd">Ctrl K</kbd>' +
      '<button type="button" class="btn btn-primary btn-sm db-search-go" data-action="dash-search-go">搜索</button>' +
      '</div>' +
      '<div class="db-top-right">' +
      '<button type="button" class="db-icon-btn" data-action="dash-bell" title="待办提醒" aria-label="待办提醒">' + bellSvg + (todos.length ? '<span class="db-bell-badge">' + todos.length + '</span>' : '') + '</button>' +
      '<button type="button" class="db-user" data-action="edit-username" title="修改称呼">' +
      '<span class="db-user-avatar">' + esc(String(userName || '招').charAt(0)) + '</span>' +
      '<span class="db-user-info"><b>' + esc(userName) + '</b><small>招聘负责人</small></span>' +
      '</button>' +
      '</div>' +
      '</header>';

    /* 空数据引导条：看板照常渲染，顶部给出一条五步上手提示 */
    var onboard = '';
    if (isEmpty) {
      var obSteps = [
        ['提报招聘需求', '填写岗位、人数、职责与任职要求'],
        ['一键转招聘项目', '自动生成项目、人才画像与 JD 草稿'],
        ['导入并解析简历', '上传 PDF / DOCX / 图片或粘贴，自动去重'],
        ['AI 筛选与人工复核', '逐条盘点、六档标签、匹配理由与不匹配项'],
        ['面试评价与人才沉淀', '生成评价表推送部门，沉淀人才库']
      ];
      onboard = '<section class="card db-onboard">' +
        '<div class="db-onboard-head"><div class="db-onboard-copy"><div class="eyebrow amber">当前还没有招聘数据</div><h2>从一份招聘需求，到一位推荐候选人</h2>' +
        '<p>五步跑通招聘流水线：先提报需求，或直接载入 4 份示例简历体验。下面看板的每个数字都会随流程自动更新，数据保存在云端数据表，团队成员共享同一份。</p></div>' +
        '<div class="db-onboard-acts"><button type="button" class="btn btn-primary" data-action="new-requisition">+ 提报第一份招聘需求</button><button type="button" class="btn btn-ghost" data-action="load-samples">载入 4 份示例简历体验</button></div></div>' +
        '<ol class="db-onboard-steps">' + obSteps.map(function (st, i) {
          return '<li><span class="step-no">' + (i + 1) + '</span><div><b>' + st[0] + '</b><small>' + st[1] + '</small></div></li>';
        }).join('') + '</ol>' +
        '<p class="db-onboard-note">示例人物、电话与业绩均为虚构数据，仅用于验证筛选流程，可随时在「系统说明」一键移除。</p></section>';
    }

    /* 拼装 */
    var html = '';
    html += topbar;
    html += '<section class="db-hero">' +
      '<div class="db-hero-copy">' +
      '<div class="db-hero-date">' + esc(dateStr) + ' · 工作台数据看板</div>' +
      '<h1 class="db-hero-title">' + greet + '，' + esc(userName) +
      '<button type="button" class="db-name-edit" data-action="edit-username" title="修改称呼" aria-label="修改称呼">✎</button></h1>' +
      '<p class="db-hero-sub">今天新增 <b>' + todayNew + '</b> 份简历 · <b>' + activeProjects.length + '</b> 个岗位在招 · 待人工复核 <b>' + reviewPending + '</b> 份 · 面试评价表 <b>' + formsAll.length + '</b> 份</p>' +
      '<div class="db-hero-acts">' +
      '<button type="button" class="btn btn-primary" data-goto="import">批量导入简历</button>' +
      '<button type="button" class="btn btn-ghost" data-action="new-requisition">+ 提报招聘需求</button>' +
      '<button type="button" class="btn btn-ghost" data-goto="projects">招聘项目与岗位</button>' +
      '</div></div>' +
      '<div class="db-hero-art" aria-hidden="true">' + DASH_HERO_ART + '</div>' +
      '<aside class="db-today">' +
      '<div class="db-today-head"><span class="db-today-ico">' + DASH_ICONS.today + '</span>今日招聘进展</div>' +
      '<div class="db-today-row"><span>今日新增简历</span><b>' + todayNew + '</b></div>' +
      '<div class="db-today-row"><span>今日 AI 筛选</span><b>' + todayScreened + '</b></div>' +
      '<div class="db-today-row"><span>今日人工确认</span><b>' + todayDecided + '</b></div>' +
      '<div class="db-today-row"><span>今日新增面试评价</span><b>' + todayForms + '</b></div>' +
      '<div class="db-today-foot"><span>较上周</span><span class="db-delta ' + deltaImp.cls + '">' + esc(deltaImp.text.replace(/^较上周\s*/, '')) + '</span></div>' +
      '</aside></section>';

    if (sampleCount) html += '<div class="sample-banner"><span>当前样本含 ' + sampleCount + ' 份虚构示例简历，正式使用前建议移除示例数据。</span><button type="button" class="link-btn" data-action="remove-samples">移除示例简历</button></div>';
    html += onboard;

    html += '<section class="db-kpi-grid" aria-label="核心指标">' + kpiHtml + '</section>';

    html += '<section class="db-mid-grid">' +
      '<article class="card db-card db-funnel-card">' +
      '<div class="db-card-head"><div class="db-card-title"><span class="db-card-ico tone-blue">' + DASH_ICONS.funnel + '</span><h3>招聘漏斗分析</h3></div><span class="card-tag">全部岗位 · 共 ' + n + ' 份</span></div>' +
      '<div class="db-funnel-wrap">' +
      '<div class="db-funnel" role="img" aria-label="招聘漏斗：' + funnelSteps.map(function (s) { return s.label + ' ' + s.count + ' 份'; }).join('，') + '">' + funnelLayers + '</div>' +
      '<div class="db-funnel-list">' + funnelRows + '</div>' +
      '</div>' +
      '<p class="db-note">AI 已盘点 ' + screenedN + ' 份，尚未盘点 ' + (n - screenedN) + ' 份；进入人工复核后仍需 HR 确认才会进入「推荐中」。</p>' +
      '</article>' +
      '<article class="card db-card db-trend-card">' +
      '<div class="db-card-head"><div class="db-card-title"><span class="db-card-ico tone-green">' + DASH_ICONS.trend + '</span><h3>招聘趋势</h3></div><span class="card-tag">近 7 天</span></div>' +
      trendSvg +
      '<div class="db-trend-legend"><span><i class="db-lg-imp"></i>简历导入</span><span><i class="db-lg-scr"></i>AI 筛选</span><span class="db-trend-sum">7 天累计：导入 ' + imp7 + ' 份 · 筛选 ' + scr7 + ' 份</span></div>' +
      (imp7 + scr7 === 0 ? '<p class="db-note">近 7 天还没有导入或筛选记录：导入简历并到 AI 筛选中心盘点后，这里会显示每日趋势。</p>' : '') +
      '</article>' +
      '<article class="card db-card db-jd-card">' +
      '<div class="db-card-head"><div class="db-card-title"><span class="db-card-ico tone-blue">' + DASH_ICONS.jd + '</span><h3>JD 管理</h3></div><button type="button" class="link-btn" data-goto="jd">管理 →</button></div>' +
      '<div class="db-jd-stats">' +
      '<div><b>' + jdCounts.published + '</b><span>已发布</span></div>' +
      '<div><b>' + jdCounts.draft + '</b><span>草稿</span></div>' +
      '<div><b>' + jdCounts.closed + '</b><span>已关闭</span></div>' +
      '</div>' +
      '<button type="button" class="btn btn-primary block db-jd-new" data-action="new-jd">+ 新建 JD</button>' +
      '<ul class="db-jd-points">' +
      '<li>基于岗位信息与人才画像快速生成</li>' +
      '<li>保存前做完整度与合规检查</li>' +
      '<li>关联招聘项目后一键发布</li>' +
      '</ul>' +
      '</article>' +
      '</section>';

    html += '<section class="db-bot-grid">' +
      '<article class="card db-card db-proj-card">' +
      '<div class="db-card-head"><div class="db-card-title"><span class="db-card-ico tone-green">' + DASH_ICONS.posts + '</span><h3>最近招聘项目</h3></div><button type="button" class="link-btn" data-goto="projects">更多 →</button></div>' +
      projHtml +
      '</article>' +
      '<article class="card db-card db-pool-card">' +
      '<div class="db-card-head"><div class="db-card-title"><span class="db-card-ico tone-cyan">' + DASH_ICONS.pool + '</span><h3>简历资源池</h3></div><button type="button" class="link-btn" data-goto="pool">更多 →</button></div>' +
      '<div class="db-big-row"><b class="db-big">' + n + '</b><div><span>总简历数</span><small class="db-delta up">本月 +' + monthNew + '</small></div></div>' +
      '<div class="db-pool-rows">' +
      '<div class="db-pool-row"><i class="db-rdot tone-blue"></i><span>本月新增</span><b>' + monthNew + '</b></div>' +
      '<div class="db-pool-row"><i class="db-rdot tone-green"></i><span>已筛选</span><b>' + screenedN + '</b></div>' +
      '<div class="db-pool-row"><i class="db-rdot tone-amber"></i><span>待处理</span><b>' + pendingProcess + '</b></div>' +
      '</div>' +
      '<div class="db-pool-acts"><button type="button" class="btn btn-soft btn-sm" data-goto="import">批量导入</button><button type="button" class="btn btn-ghost btn-sm" data-goto="pool">查简历</button></div>' +
      '</article>' +
      '<article class="card db-card db-todo-card">' +
      '<div class="db-card-head"><div class="db-card-title"><span class="db-card-ico tone-amber">' + DASH_ICONS.todo + '</span><h3>待办与动态</h3></div>' + segHtml + '</div>' +
      (dashTab === 'log' ? logHtml : todoHtml) +
      '</article>' +
      '<article class="card db-card db-talent-card">' +
      '<div class="db-card-head"><div class="db-card-title"><span class="db-card-ico tone-violet">' + DASH_ICONS.talent + '</span><h3>人才库</h3></div><button type="button" class="link-btn" data-goto="talent">更多 →</button></div>' +
      '<div class="db-big-row"><b class="db-big">' + talentTotal + '</b><div><span>人才总数</span><small class="db-delta flat">本月 +' + talentsThisMonth + '</small></div></div>' +
      (talentTotal ? '<div class="db-avatars">' + avatars + '</div>' : '<p class="db-mini-empty">还没有沉淀人才：AI 筛选完成后自动归档。</p>') +
      '<div class="db-talent-search"><input class="input" type="text" id="dash-talent-search" placeholder="搜索人才（回车搜索）" autocomplete="off" aria-label="搜索人才"><button type="button" class="btn btn-soft btn-sm" data-action="dash-search-talent">搜索</button></div>' +
      '</article>' +
      '</section>';

    html += '<p class="db-footnote">看板数据全部来自云端数据表保存的招聘记录与本地规则引擎计算结果（非大模型）；每日趋势按今天向前 7 个自然日统计，不作预测。</p>';
    return html;
  }

  /* ---------------- 工作台顶栏：全局搜索 ---------------- */

  function openGlobalSearchFromDash() {
    var inp = qs('#dash-search');
    ui.dashSearch = inp ? String(inp.value || '') : (ui.dashSearch || '');
    openGlobalSearch(ui.dashSearch);
  }
  function snippetAround(text, q) {
    var s = String(text || '').replace(/\s+/g, ' ');
    var i = s.toLowerCase().indexOf(String(q || '').toLowerCase());
    if (i < 0) return '';
    var from = Math.max(0, i - 16), to = Math.min(s.length, i + String(q).length + 26);
    return (from > 0 ? '…' : '') + s.slice(from, to) + (to < s.length ? '…' : '');
  }
  function globalSearchAll(q) {
    var lq = String(q || '').toLowerCase();
    function has(v) { return String(v == null ? '' : v).toLowerCase().indexOf(lq) >= 0; }
    function hit(list, fn) { return list.filter(fn).slice(0, 5); }
    return {
      jobs: hit(state.jobs, function (j) { return has(j.name) || has(j.dept) || has(j.level) || has(j.manager); }),
      projects: hit(state.projects, function (p) { return has(p.name) || has(p.code); }),
      reqs: hit(state.requisitions, function (r) { return has(r.title) || has(r.code) || has(r.dept); }),
      jds: hit(state.jds, function (j) { return has(j.title) || has(j.code) || has(j.dept) || has(j.location); }),
      cands: hit(state.candidates, function (c) {
        var ex = (c.analysis && c.analysis.extracted) || {};
        var skills = (ex.skills || []).map(function (sk) { return sk.tag; }).join(' ');
        return has(c.name) || has(c.fileName) || has(c.channel) || has(skills) || has(c.rawText);
      }),
      talents: hit(state.talents, function (t) {
        return has(t.name) || has(t.jobName) || has(t.channel) || has((t.skills || []).join(' '));
      })
    };
  }
  function openGlobalSearch(q) {
    q = String(q || '').trim();
    if (!q) { toast('请输入关键词：岗位、候选人、简历、JD、项目或需求编号', 'info'); return; }
    var r = globalSearchAll(q);
    var total = r.jobs.length + r.projects.length + r.reqs.length + r.jds.length + r.cands.length + r.talents.length;
    function group(title, items, render) {
      if (!items.length) return '';
      return '<div class="gs-group"><div class="gs-group-head"><b>' + title + '</b><em>' + items.length + (items.length >= 5 ? '+' : '') + '</em></div>' +
        items.map(render).join('') + '</div>';
    }
    var body = '<p class="modal-lead">在岗位、招聘项目 / 需求、JD、候选人简历与人才库中查找「<b>' + esc(q) + '</b>」，共 <b>' + total + '</b> 条结果；点击结果可直达对应页面。数据来自云端数据表。</p>';
    if (!total) {
      body += '<div class="mini-empty"><b>没有匹配「' + esc(q) + '」的记录</b><span>换个关键词试试：岗位名称、候选人姓名、技能（如 招投标）、渠道（如 猎头）、JD 标题、项目编号或需求名称。</span></div>';
    } else {
      body += group('岗位信息', r.jobs, function (x) {
        return '<button type="button" class="gs-hit" data-gs-kind="job" data-gs-id="' + esc(x.id) + '"><span class="gs-ico">岗</span><span class="gs-main"><b>' + esc(x.name) + (x.id === state.activeJobId ? '<i class="gs-cur">当前岗位</i>' : '') + '</b><small>' + esc([x.dept, x.level, x.manager ? '用人经理 ' + x.manager : ''].filter(Boolean).join(' · ') || '未填写部门与职级') + ' · 关键词 ' + countKeywords(x) + ' 个</small></span></button>';
      });
      body += group('候选人 / 简历', r.cands, function (x) {
        var ex = (x.analysis && x.analysis.extracted) || {};
        var snip = snippetAround(x.rawText, q);
        var jobName = (jobById(x.jobId) || {}).name || '';
        var meta = [jobName, STAGE_LABELS[x.stage] || x.stage, x.channel || '未标记', (ex.skills || []).map(function (sk) { return sk.tag; }).slice(0, 3).join(' / ')].filter(Boolean).join(' · ');
        return '<button type="button" class="gs-hit" data-gs-kind="candidate" data-gs-id="' + esc(x.id) + '"><span class="gs-ico">' + esc(String(x.name || '?').charAt(0)) + '</span><span class="gs-main"><b>' + esc(x.name || '未识别候选人') + (x.aiScreen ? '<i class="gs-tag">' + esc(x.aiScreen.label) + '</i>' : '') + '</b><small>' + esc(meta) + '</small>' + (snip ? '<small class="gs-snip">' + esc(snip) + '</small>' : '') + '</span></button>';
      });
      body += group('JD', r.jds, function (x) {
        return '<button type="button" class="gs-hit" data-gs-kind="jd" data-gs-id="' + esc(x.id) + '"><span class="gs-ico">JD</span><span class="gs-main"><b>' + esc(x.title) + '</b><small>' + esc([x.code, JD_STATUS[x.status] || x.status, x.dept, x.location].filter(Boolean).join(' · ')) + '</small></span></button>';
      });
      body += group('招聘项目', r.projects, function (x) {
        return '<button type="button" class="gs-hit" data-gs-kind="project" data-gs-id="' + esc(x.id) + '"><span class="gs-ico">项</span><span class="gs-main"><b>' + esc(x.name) + '</b><small>' + esc([x.code, PROJECT_STATUS[x.status] || x.status, '需求 ' + x.headcount + ' 人'].filter(Boolean).join(' · ')) + '</small></span></button>';
      });
      body += group('招聘需求', r.reqs, function (x) {
        return '<button type="button" class="gs-hit" data-gs-kind="req" data-gs-id="' + esc(x.id) + '"><span class="gs-ico">需</span><span class="gs-main"><b>' + esc(x.title) + '</b><small>' + esc([x.code, REQ_STATUS[x.status] || x.status, x.dept].filter(Boolean).join(' · ')) + '</small></span></button>';
      });
      body += group('人才库', r.talents, function (x) {
        return '<button type="button" class="gs-hit" data-gs-kind="talent" data-gs-id="' + esc(x.id) + '"><span class="gs-ico">才</span><span class="gs-main"><b>' + esc(x.name) + (E.MATCH_TAG_LABELS[x.tag] ? '<i class="gs-tag">' + esc(E.MATCH_TAG_LABELS[x.tag]) + '</i>' : '') + '</b><small>' + esc([x.jobName, '匹配分 ' + fmtNum(x.score), (x.skills || []).slice(0, 3).join(' / ')].filter(Boolean).join(' · ')) + '</small></span></button>';
      });
    }
    openModal({ title: '全局搜索', size: 'lg', body: body, actions: [{ label: '关闭', kind: 'ghost' }] });
  }
  function handleGlobalHit(kind, id) {
    closeModal();
    if (kind === 'job') {
      var j = jobById(id); if (!j) return;
      ui.projectsTab = 'positions';
      switchViewDirect('projects');
      setTimeout(function () {
        var card = qs('.pos-card[data-job-id="' + id + '"]');
        if (card) {
          try { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { card.scrollIntoView(); }
          card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash');
        }
      }, 40);
      toast('已定位到岗位信息：' + j.name, 'info');
      return;
    }
    if (kind === 'candidate') {
      if (ui.view !== 'pool') switchViewDirect('pool');
      openDrawer(id);
      return;
    }
    if (kind === 'jd') {
      switchViewDirect('jd');
      previewJd(id);
      return;
    }
    if (kind === 'project') {
      ui.projectsTab = 'projects'; ui.projFilter = 'all';
      switchViewDirect('projects');
      gotoProjectCard(id);
      return;
    }
    if (kind === 'req') {
      ui.projectsTab = 'requisitions'; ui.reqFilter = 'all';
      switchViewDirect('projects');
      return;
    }
    if (kind === 'talent') {
      var t = state.talents.filter(function (x) { return x.id === id; })[0];
      ui.talentSearch = t ? t.name : ''; ui.talentTag = 'all'; ui.talentGroup = 'all';
      switchViewDirect('talent');
      if (ui.talentSearch) toast('已在人才库搜索「' + ui.talentSearch + '」', 'info');
      return;
    }
  }

  /* ---------------- 视图二：招聘项目（需求提报 → 一键转招聘项目） ---------------- */

  function reqSummaryChips() {
    var counts = { all: state.requisitions.length, submitted: 0, converted: 0, closed: 0 };
    state.requisitions.forEach(function (r) { counts[r.status] = (counts[r.status] || 0) + 1; });
    return counts;
  }
  function renderProjects() {
    var tab = ui.projectsTab === 'requisitions' ? 'requisitions' : (ui.projectsTab === 'positions' ? 'positions' : 'projects');
    var reqCounts = reqSummaryChips();
    var submittedN = reqCounts.submitted || 0;
    viewEl.innerHTML = pageHead('02 / 招聘项目', '招聘项目与岗位信息', '招聘岗位信息与招聘项目都在这里维护：先提报需求，一键转为招聘项目并自动生成岗位信息（人才画像 + JD 草稿）；每个项目下可查看岗位门槛、画像与候选人。',
      '<button type="button" class="btn btn-ghost" data-action="template-new">+ 新建岗位画像</button><button type="button" class="btn btn-primary" data-action="new-requisition">+ 提报招聘需求</button>') +
      '<div class="seg-tabs proj-tabs">' +
      '<button type="button" class="seg-tab' + (tab === 'projects' ? ' active' : '') + '" data-proj-tab="projects">招聘项目<em>' + state.projects.length + '</em></button>' +
      '<button type="button" class="seg-tab' + (tab === 'positions' ? ' active' : '') + '" data-proj-tab="positions">岗位信息<em>' + state.jobs.length + '</em></button>' +
      '<button type="button" class="seg-tab' + (tab === 'requisitions' ? ' active' : '') + '" data-proj-tab="requisitions">需求提报单<em>' + state.requisitions.length + '</em>' + (submittedN ? '<span class="seg-dot" title="' + submittedN + ' 份待转项目"></span>' : '') + '</button>' +
      '<span class="seg-hint">流程：需求提报 → 一键转招聘项目 → 岗位信息（画像 + JD）→ 筛选候选人</span>' +
      '</div>' +
      '<div id="proj-panel"></div>';
    if (tab === 'projects') renderProjectsList(); else if (tab === 'positions') renderPositionsList(); else renderRequisitionsList();
  }
  function renderPositionsList() {
    var box = qs('#proj-panel'); if (!box) return;
    box.innerHTML = '<div class="pos-grid">' + state.jobs.map(function (job) {
      var active = job.id === state.activeJobId;
      var projs = state.projects.filter(function (p) { return p.jobId === job.id; });
      var cands = state.candidates.filter(function (c) { return c.jobId === job.id; });
      var th = E.normalizeThresholds(job.thresholds);
      var recN = cands.filter(function (c) { return c.stage === 'recommended'; }).length;
      var jds = state.jds.filter(function (j) { return j.jobId === job.id; });
      return '<article class="card pos-card' + (active ? ' is-active' : '') + '" data-job-id="' + esc(job.id) + '">' +
        '<div class="pos-top">' + (active ? '<span class="pos-active-pill">当前岗位</span>' : '<span class="pos-idle-pill">未启用</span>') +
        '<span class="pos-code">' + esc(job.dept || '部门未填写') + '</span>' +
        (jds.length ? '<button type="button" class="link-chip" data-action="preview-jd" data-id="' + esc(jds[0].id) + '">' + esc(jds[0].code) + ' · ' + JD_STATUS[jds[0].status] + '</button>' : '') +
        '</div>' +
        '<h3 class="pos-name">' + esc(job.name || '未命名岗位') + '</h3>' +
        '<div class="pos-meta">' + esc([job.dept, job.level, job.manager ? '用人经理 ' + job.manager : ''].filter(Boolean).join(' · ') || '未填写部门与职级') + '</div>' +
        '<div class="pos-gates chip-row">' + gateChips(job) + '</div>' +
        '<div class="pos-stats">' +
        '<div><b>' + countKeywords(job) + '</b><span>画像关键词</span></div>' +
        '<div><b>' + th.pass + ' / ' + th.review + '</b><span>通过线 / 复核线</span></div>' +
        '<div><b>' + cands.length + '</b><span>在库候选人</span></div>' +
        '<div><b>' + recN + '</b><span>推荐中</span></div>' +
        '</div>' +
        '<div class="pos-links">' + (projs.length ? projs.map(function (p) {
          return '<button type="button" class="link-chip" data-action="goto-project-card" data-id="' + esc(p.id) + '">项目 ' + esc(p.code) + ' · ' + PROJECT_STATUS[p.status] + '</button>';
        }).join('') : '<span class="link-chip static muted">尚未关联招聘项目</span>') + '</div>' +
        '<div class="pos-actions">' +
        (active ? '' : '<button type="button" class="btn btn-primary btn-sm" data-action="switch-job" data-id="' + esc(job.id) + '">设为当前岗位</button>') +
        '<button type="button" class="btn btn-soft btn-sm" data-action="edit-job-profile" data-id="' + esc(job.id) + '">编辑岗位信息</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="job-pool" data-id="' + esc(job.id) + '">查看候选人</button>' +
        '</div>' +
        '</article>';
    }).join('') + '</div>' +
      '<p class="field-hint list-foot">岗位信息包括岗位名称、部门、职级、用人经理，以及准入标准（学历 / 年限 / 必备技能）、画像关键词与分数线。「编辑岗位信息」进入画像页修改；切换当前岗位后，简历资源池、AI 筛选与人工复核均按该岗位标准执行。</p>';
  }
  function renderProjectsList() {
    var box = qs('#proj-panel'); if (!box) return;
    var counts = { all: state.projects.length, active: 0, paused: 0, done: 0 };
    state.projects.forEach(function (p) { counts[p.status] = (counts[p.status] || 0) + 1; });
    var filter = PROJECT_STATUS[ui.projFilter] || ui.projFilter === 'all' ? ui.projFilter : 'all';
    var list = state.projects.filter(function (p) { return filter === 'all' || p.status === filter; });
    list = list.slice().sort(function (a, b) {
      var sa = a.status === 'active' ? 0 : 1, sb = b.status === 'active' ? 0 : 1;
      if (sa !== sb) return sa - sb;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
    var chips = '<div class="filter-chips">' + [['all', '全部'], ['active', '进行中'], ['paused', '已暂停'], ['done', '已完成']].map(function (d) {
      return '<button type="button" class="filter-chip' + (ui.projFilter === d[0] ? ' active' : '') + '" data-proj-filter="' + d[0] + '">' + d[1] + '<em>' + (counts[d[0]] || 0) + '</em></button>';
    }).join('') + '</div>';
    if (!list.length) {
      box.innerHTML = chips + '<section class="card">' + (state.projects.length ? emptyNote('该状态下没有招聘项目', '切换上方筛选查看其他项目。') :
        '<div class="big-empty"><div class="big-empty-ico">' + ICONS.projects + '</div><b>还没有招聘项目</b><span>先提报一份招聘需求，再点「一键转招聘项目」，系统会自动生成项目、人才画像与 JD 草稿。</span><div class="big-empty-actions"><button type="button" class="btn btn-primary" data-action="new-requisition">+ 提报招聘需求</button><button type="button" class="btn btn-ghost" data-proj-tab="requisitions">查看需求提报单</button></div></div>') + '</section>';
      return;
    }
    box.innerHTML = chips + '<div class="proj-grid">' + list.map(function (p) {
      var st = projectStats(p);
      var job = jobById(p.jobId), jd = p.jdId ? jdById(p.jdId) : null;
      var th = job ? E.normalizeThresholds(job.thresholds) : null;
      var priCls = p.priority === 'high' ? ' pill-reject' : p.priority === 'mid' ? ' pill-review' : ' pill-neutral';
      var statusCls = p.status === 'active' ? 'pill-pass' : p.status === 'paused' ? 'pill-review' : 'pill-neutral';
      return '<article class="card proj-card" data-project-id="' + esc(p.id) + '">' +
        '<div class="proj-card-top"><span class="proj-code">' + esc(p.code) + '</span><span class="pill ' + statusCls + '">' + PROJECT_STATUS[p.status] + '</span><span class="pill' + priCls + '">优先级 ' + (PRIORITY_LABELS[p.priority] || '中') + '</span></div>' +
        '<h3 class="proj-name">' + esc(p.name) + '</h3>' +
        '<div class="proj-meta">' + esc([job ? job.dept : '', p.targetDate ? '期望到岗 ' + p.targetDate : '', p.createdAt ? '创建于 ' + fmtShort(p.createdAt) : ''].filter(Boolean).join(' · ') || '未填写部门与到岗时间') + '</div>' +
        '<div class="proj-jobinfo">' +
        '<div class="proj-jobinfo-head"><span class="proj-jobinfo-tag">岗位信息</span><b>' + (job ? esc(job.name) : '未关联岗位画像') + '</b>' +
        (job && (job.level || job.manager) ? '<span class="proj-jobinfo-meta">' + esc([job.level, job.manager ? '用人经理 ' + job.manager : ''].filter(Boolean).join(' · ')) + '</span>' : '') + '</div>' +
        (job ? '<div class="chip-row">' + gateChips(job) + '</div>' : '') +
        (job ? '<div class="proj-jobinfo-foot">画像关键词 ' + countKeywords(job) + ' 个 · 通过线 ' + th.pass + ' / 复核线 ' + th.review + '</div>' : '') +
        '</div>' +
        '<div class="proj-nums"><div><b>' + p.headcount + '</b><span>需求人数</span></div><div><b>' + st.recommended + '</b><span>推荐中</span></div><div><b>' + st.reviewPending + '</b><span>待复核</span></div><div><b>' + st.total + '</b><span>在库简历</span></div></div>' +
        '<div class="proj-progress-row"><span class="proj-progress"><i style="width:' + st.progress + '%"></i></span><em>' + st.progress + '%</em></div>' +
        '<div class="proj-links">' +
        (jd ? '<button type="button" class="link-chip" data-action="preview-jd" data-id="' + esc(jd.id) + '">JD ' + esc(jd.code) + ' · ' + JD_STATUS[jd.status] + '</button>' : '<span class="link-chip static muted">尚未生成 JD</span>') +
        (p.requisitionId && requirementById(p.requisitionId) ? '<span class="link-chip static">来源需求 ' + esc(requirementById(p.requisitionId).code) + '</span>' : '') +
        '</div>' +
        '<div class="proj-actions">' +
        (job && job.id !== state.activeJobId ? '<button type="button" class="btn btn-primary btn-sm" data-action="switch-job" data-id="' + esc(job.id) + '">设为当前岗位</button>' : '') +
        (job ? '<button type="button" class="btn btn-soft btn-sm" data-action="open-project" data-id="' + esc(p.id) + '">查看候选人</button>' : '') +
        (job ? '<button type="button" class="btn btn-ghost btn-sm" data-action="edit-job-profile" data-id="' + esc(job.id) + '">编辑岗位信息</button>' : '') +
        (p.status === 'active' ? '<button type="button" class="btn btn-ghost btn-sm" data-action="proj-pause" data-id="' + esc(p.id) + '">暂停</button>' : p.status === 'paused' ? '<button type="button" class="btn btn-ghost btn-sm" data-action="proj-resume" data-id="' + esc(p.id) + '">恢复</button>' : '') +
        (p.status !== 'done' ? '<button type="button" class="btn btn-ghost btn-sm" data-action="proj-done" data-id="' + esc(p.id) + '">标记完成</button>' : '') +
        '<button type="button" class="btn btn-ghost btn-sm danger-text" data-action="proj-delete" data-id="' + esc(p.id) + '">删除</button>' +
        '</div>' +
        '</article>';
    }).join('') + '</div>' +
      '<p class="field-hint list-foot">项目进度按「推荐中人数 ÷ 需求人数」计算；删除项目只删除项目记录，不会删除人才画像与候选人。</p>';
  }
  function renderRequisitionsList() {
    var box = qs('#proj-panel'); if (!box) return;
    var counts = reqSummaryChips();
    var filter = REQ_STATUS[ui.reqFilter] || ui.reqFilter === 'all' ? ui.reqFilter : 'all';
    var list = state.requisitions.filter(function (r) { return filter === 'all' || r.status === filter; });
    var chips = '<div class="filter-chips">' + [['all', '全部'], ['submitted', '已提报'], ['converted', '已转项目'], ['closed', '已关闭']].map(function (d) {
      return '<button type="button" class="filter-chip' + (ui.reqFilter === d[0] ? ' active' : '') + '" data-req-filter="' + d[0] + '">' + d[1] + '<em>' + (counts[d[0]] || 0) + '</em></button>';
    }).join('') + '</div>';
    if (!list.length) {
      box.innerHTML = chips + '<section class="card">' + (state.requisitions.length ? emptyNote('该状态下没有需求提报单', '切换上方筛选查看其他需求。') :
        '<div class="big-empty"><div class="big-empty-ico">' + ICONS.jd + '</div><b>还没有招聘需求</b><span>像填一张内部用人申请单一样提报需求，再一键转为招聘项目。</span><div class="big-empty-actions"><button type="button" class="btn btn-primary" data-action="new-requisition">+ 提报招聘需求</button></div></div>') + '</section>';
      return;
    }
    box.innerHTML = chips + '<div class="req-list">' + list.map(function (r) {
      var stCls = r.status === 'submitted' ? 'pill-review' : r.status === 'converted' ? 'pill-pass' : 'pill-neutral';
      var priCls = r.priority === 'high' ? ' pill-reject' : r.priority === 'mid' ? ' pill-review' : ' pill-neutral';
      var proj = r.projectId ? projectById(r.projectId) : null;
      return '<article class="card req-card">' +
        '<div class="req-top"><span class="proj-code">' + esc(r.code) + '</span><span class="pill ' + stCls + '">' + REQ_STATUS[r.status] + '</span><span class="pill' + priCls + '">优先级 ' + (PRIORITY_LABELS[r.priority] || '中') + '</span><span class="req-family">' + esc(JOB_FAMILY_LABELS[r.jobFamily] || '其他') + '</span></div>' +
        '<h3 class="req-title">' + esc(r.title) + '</h3>' +
        '<div class="req-meta">' + esc([r.dept, r.level, r.headcount + ' 人', r.location, r.salaryRange, r.expectDate ? '期望到岗 ' + r.expectDate : ''].filter(Boolean).join(' · ')) + '</div>' +
        '<div class="req-body">' +
        (r.responsibilities ? '<div class="req-block"><span>岗位职责</span><p>' + esc(r.responsibilities).replace(/\n/g, '<br>') + '</p></div>' : '') +
        (r.requirements ? '<div class="req-block"><span>任职要求</span><p>' + esc(r.requirements).replace(/\n/g, '<br>') + '</p></div>' : '') +
        (r.attachment ? '<div class="req-attach">' + attachmentBadgeHtml(r.attachment) + '</div>' : '') +
        '</div>' +
        '<div class="req-foot"><span class="req-by">' + esc([r.requester ? '提报人 ' + r.requester : '提报人未填写', '提报于 ' + fmtDateTime(r.createdAt)].join(' · ')) + (proj ? ' · 已生成项目 ' + esc(proj.code) : '') + '</span>' +
        '<div class="req-actions">' +
        (r.status === 'submitted' ? '<button type="button" class="btn btn-primary btn-sm" data-action="convert-requisition" data-id="' + esc(r.id) + '">一键转招聘项目</button><button type="button" class="btn btn-ghost btn-sm" data-action="close-requisition" data-id="' + esc(r.id) + '">关闭需求</button>' : '') +
        (r.status === 'converted' && proj ? '<button type="button" class="btn btn-soft btn-sm" data-action="view-project" data-id="' + esc(proj.id) + '">查看项目</button>' : '') +
        (r.status === 'closed' ? '<button type="button" class="btn btn-ghost btn-sm" data-action="reopen-requisition" data-id="' + esc(r.id) + '">重新打开</button>' : '') +
        (r.status !== 'converted' ? '<button type="button" class="btn btn-ghost btn-sm danger-text" data-action="delete-requisition" data-id="' + esc(r.id) + '">删除</button>' : '') +
        '</div></div>' +
        '</article>';
    }).join('') + '</div>';
  }
  /* ---------------- 需求 / JD 附件：上传 → 解析关键词 → 回填表单 ---------------- */

  var PAPERCLIP_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 11.5l-8.2 8.2a4.2 4.2 0 0 1-6-6l8.7-8.7a2.8 2.8 0 0 1 4 4l-8.6 8.6a1.4 1.4 0 0 1-2-2l7.9-7.9"/></svg>';

  function attachFieldIds(kind) {
    if (kind === 'req') return { title: 'req-title', dept: 'req-dept', level: '', location: 'req-location', headcount: 'req-headcount', resp: 'req-resp', req: 'req-req', bonus: '' };
    return { title: 'jd-title', dept: 'jd-dept', level: 'jd-level', location: 'jd-location', headcount: '', resp: 'jd-resp', req: 'jd-req', bonus: 'jd-bonus' };
  }
  function resetAttachState(kind, existing) {
    ui.attach = null; ui.attachSaved = existing && existing.name ? clone(existing) : null; ui.attachRemoved = false;
    if (ui.attachSaved) {
      var ex = ui.attachSaved;
      ui.attach = {
        kind: kind, busy: false, source: 'saved', fileName: ex.name, size: Number(ex.size) || 0,
        chars: Number(ex.chars) || 0, error: '', savedMeta: ex, applied: [],
        result: {
          keywords: clone(ex.keywords || []), responsibilities: [], requirements: '', bonus: '',
          education: ex.education || '', minYears: Number(ex.minYears) || 0, chars: Number(ex.chars) || 0,
          templateName: ex.templateName || '', note: ''
        }
      };
    }
  }
  function attachKwList(att) {
    return ((att && att.keywords) || []).map(function (k) { return typeof k === 'string' ? k : k.text; }).filter(Boolean);
  }
  function attachKeywordChips(kws, limit) {
    var list = (kws || []).map(function (k) { return typeof k === 'string' ? { text: k, group: 'custom' } : k; }).filter(function (k) { return k && k.text; });
    limit = limit || 24;
    var shown = list.slice(0, limit).map(function (k) {
      var g = ATTACH_GROUP_LABELS[k.group] ? k.group : 'custom';
      return '<span class="ak-chip ak-' + g + '" title="' + esc((ATTACH_GROUP_LABELS[g] || '关键词') + (k.weight ? ' · 权重 ' + k.weight : '')) + '">' + esc(k.text) + '</span>';
    }).join('');
    if (list.length > limit) shown += '<span class="ak-more">+' + (list.length - limit) + ' 个</span>';
    return shown;
  }
  function attachmentBadgeHtml(att) {
    if (!att || !att.name) return '';
    var list = attachKwList(att);
    return '<div class="attach-badge">' +
      '<span class="attach-badge-file">' + PAPERCLIP_SVG + '<b>' + esc(att.name) + '</b><small>' + (att.chars ? att.chars + ' 字 · ' : '') + '解析关键词 ' + list.length + ' 个</small></span>' +
      (list.length ? '<span class="ak-chips">' + attachKeywordChips(list, 8) + '</span>' : '') +
      '</div>';
  }
  function attachFixButtonsHtml(kind) {
    var a = ui.attach;
    if (!a || a.source !== 'upload' || !a.result) return '';
    var ids = attachFieldIds(kind), info = a.result;
    function cur(id) { var el = id ? qs('#' + id) : null; return el ? String(el.value || '').trim() : ''; }
    var btns = [];
    var respText = (info.responsibilities || []).join('\n');
    if (respText && cur(ids.resp) !== respText) {
      btns.push('<button type="button" class="btn btn-soft btn-sm" data-attach-op="fill-resp" data-kind="' + kind + '">用附件替换岗位职责</button>');
      btns.push('<button type="button" class="btn btn-ghost btn-sm" data-attach-op="append-resp" data-kind="' + kind + '">追加到职责末尾</button>');
    }
    if (info.requirements && cur(ids.req) !== String(info.requirements).trim()) {
      btns.push('<button type="button" class="btn btn-soft btn-sm" data-attach-op="fill-req" data-kind="' + kind + '">用附件替换任职要求</button>');
      btns.push('<button type="button" class="btn btn-ghost btn-sm" data-attach-op="append-req" data-kind="' + kind + '">追加到要求末尾</button>');
    }
    if (ids.bonus && info.bonus && cur(ids.bonus) !== String(info.bonus).trim()) {
      btns.push('<button type="button" class="btn btn-soft btn-sm" data-attach-op="fill-bonus" data-kind="' + kind + '">填入加分项</button>');
    }
    if (!btns.length) return '';
    return '<div class="attach-fix"><span>表单已有内容，可按需覆盖或追加：</span>' + btns.join('') + '</div>';
  }
  function attachPanelHtml(kind) {
    var a = ui.attach && ui.attach.kind === kind ? ui.attach : null;
    var inputId = kind + '-attach-input';
    var title = kind === 'req' ? '招聘需求附件' : 'JD 附件';
    var exists = !!(ui.attachSaved && ui.attachSaved.name && !ui.attachRemoved);
    var hasAtt = !!((a && a.result) || exists);
    var head = '<div class="attach-head">' +
      '<div class="attach-head-copy"><span class="attach-ico">' + PAPERCLIP_SVG + '</span><div><b>' + title + '（可选）</b><small>上传 TXT / MD / PDF / DOCX / 图片（≤5MB），解析岗位职责、任职要求、门槛与关键词并回填表单</small></div></div>' +
      '<div class="attach-acts">' +
      '<button type="button" class="btn btn-ghost btn-sm" data-attach-op="pick" data-kind="' + kind + '">' + (hasAtt ? '重新选择附件' : '选择附件') + '</button>' +
      (hasAtt ? '<button type="button" class="btn btn-ghost btn-sm danger-text" data-attach-op="clear" data-kind="' + kind + '">移除附件</button>' : '') +
      '</div></div>' +
      '<input type="file" id="' + inputId + '" accept=".txt,.md,.pdf,.docx,.png,.jpg,.jpeg,.webp,.bmp,.gif,text/plain,application/pdf,image/*" hidden>';
    var status = '';
    if (a && a.busy) {
      status = '<div class="attach-status parsing"><span class="attach-spin"></span>正在读取附件并解析关键词…（PDF / DOCX / 图片首次解析需联网加载解析库）</div>';
    } else if (a && a.error) {
      status = '<div class="attach-status error">解析失败：' + esc(a.error) + '</div>';
    } else if (a && a.result) {
      var r = a.result, n = (r.keywords || []).length;
      var metaBits = [];
      if (r.education) metaBits.push('学历 ' + r.education + '及以上');
      if (r.minYears) metaBits.push('≥ ' + r.minYears + ' 年经验');
      if (r.headcount) metaBits.push('需求 ' + r.headcount + ' 人');
      var applied = (a.applied || []).filter(Boolean);
      status = '<div class="attach-result">' +
        '<div class="attach-meta"><span class="attach-ok">' + (a.source === 'saved' ? '已保存附件' : '已解析') + '</span><b class="attach-fname">' + esc(a.fileName) + '</b>' +
        '<span>' + (r.chars || a.chars || 0) + ' 字 · 关键词 ' + n + ' 个' + (r.templateName ? ' · 模板参考「' + esc(r.templateName) + '」' : '') + '</span>' +
        (metaBits.length ? '<span>识别门槛：' + esc(metaBits.join(' / ')) + '</span>' : '') + '</div>' +
        (n ? '<div class="ak-chips">' + attachKeywordChips(r.keywords, 24) + '</div>' : '') +
        (a.source === 'upload' && applied.length ? '<div class="attach-applied">已回填：' + esc(applied.join('、')) + '（请核对后' + (kind === 'req' ? '提报' : '保存') + '）</div>' : '') +
        (a.source === 'saved' ? '<div class="attach-applied">当前' + (kind === 'req' ? '需求' : ' JD ') + '已保存该附件的关键词；重新选择附件可替换解析结果。</div>' : '') +
        attachFixButtonsHtml(kind) +
        '<p class="attach-note">' + esc(r.note || '本地规则解析，不是大模型；识别结果仅供参考，请人工核对。') + '</p>' +
        '</div>';
    } else {
      status = '<div class="attach-status idle">尚未上传附件；也可以直接填写岗位职责与任职要求。</div>';
    }
    return head + '<div class="attach-status-wrap" id="attach-status">' + status + '</div>';
  }
  function renderAttachPanel(kind) {
    var box = qs('#attach-block'); if (!box) return;
    if (box.dataset.attachKind !== kind) return;
    box.innerHTML = attachPanelHtml(kind);
  }
  function applyAttachmentToForm(kind, info, onlyEmpty) {
    var ids = attachFieldIds(kind), applied = [];
    function setVal(id, val) {
      if (!id || val == null || val === '') return false;
      var el = qs('#' + id); if (!el) return false;
      var cur = String(el.value || '').trim();
      if (onlyEmpty && cur) return false;
      if (cur === String(val).trim()) return false;
      el.value = val;
      return true;
    }
    if (setVal(ids.title, info.title)) applied.push(kind === 'req' ? '岗位名称' : 'JD 标题');
    if (setVal(ids.dept, info.dept)) applied.push('所属部门');
    if (setVal(ids.level, info.level)) applied.push('职级');
    if (setVal(ids.location, info.location)) applied.push('工作地点');
    if (ids.headcount && info.headcount) {
      var hcEl = qs('#' + ids.headcount);
      var hcCur = hcEl ? String(hcEl.value || '').trim() : '';
      if (hcEl && (!onlyEmpty || !hcCur || hcCur === '1') && hcCur !== String(info.headcount)) {
        hcEl.value = String(info.headcount);
        applied.push('需求人数');
      }
    }
    if (setVal(ids.resp, (info.responsibilities || []).join('\n'))) applied.push('岗位职责');
    if (setVal(ids.req, info.requirements)) applied.push('任职要求');
    if (setVal(ids.bonus, info.bonus)) applied.push('加分项');
    return applied;
  }
  function buildAttachmentMeta(a) {
    var r = a.result || {};
    return {
      name: a.fileName || '附件', size: Number(a.size) || 0, chars: Number(r.chars || a.chars) || 0,
      education: r.education || '', minYears: Number(r.minYears) || 0, templateName: r.templateName || '',
      keywords: (r.keywords || []).map(function (k) {
        return typeof k === 'string' ? { text: k, group: 'custom', weight: 3 } : { text: k.text, group: k.group || 'custom', weight: Number(k.weight) || 3 };
      }).filter(function (k) { return k.text; }),
      parsedAt: new Date().toISOString()
    };
  }
  function currentAttachmentMeta() {
    var a = ui.attach;
    if (a && a.result) {
      if (a.source === 'saved') return ui.attachSaved ? clone(ui.attachSaved) : buildAttachmentMeta(a);
      return buildAttachmentMeta(a);
    }
    if (ui.attachRemoved) return null;
    return ui.attachSaved ? clone(ui.attachSaved) : null;
  }
  async function handleAttachFile(kind, file) {
    if (!file) return;
    if (ui.attach && ui.attach.busy) { toast('正在解析附件，请稍候', 'info'); return; }
    ui.attach = { kind: kind, busy: true, source: 'upload', fileName: file.name, size: file.size, chars: 0, error: '', savedMeta: null, result: null, applied: [] };
    ui.attachRemoved = false;
    renderAttachPanel(kind);
    try {
      var text = await parseUploadedFile(file);
      var info = E.extractAttachmentInfo(text, D.TEMPLATES);
      if (!info || (!info.keywords.length && !info.responsibilities.length && !info.requirements && !info.title)) {
        throw new Error('未识别到岗位职责、任职要求、门槛或关键词，请换一份附件或直接填写');
      }
      var applied = applyAttachmentToForm(kind, info, true);
      ui.attach = { kind: kind, busy: false, source: 'upload', fileName: file.name, size: file.size, chars: info.chars, error: '', savedMeta: null, result: info, applied: applied };
      renderAttachPanel(kind);
      var abox = qs('#attach-block');
      if (abox) { try { abox.scrollIntoView({ block: 'nearest' }); } catch (e3) { /* ignore */ } }
      var msg = '附件已解析：关键词 ' + info.keywords.length + ' 个';
      if (applied.length) msg += '，已回填 ' + applied.join(' / ');
      toast(msg + '；请核对后' + (kind === 'req' ? '提报' : '保存'), 'success');
    } catch (err) {
      var emsg = (err && err.message) || '附件解析失败';
      ui.attach = { kind: kind, busy: false, source: 'upload', fileName: file.name, size: file.size, chars: 0, error: emsg, savedMeta: null, result: null, applied: [] };
      renderAttachPanel(kind);
      toast('附件解析失败：' + emsg, 'error');
    }
  }
  function handleAttachOp(op, kind) {
    kind = kind === 'jd' ? 'jd' : 'req';
    if (ui.attach && ui.attach.busy) { toast('正在解析附件，请稍候', 'info'); return; }
    if (op === 'pick') {
      var inp = qs('#' + kind + '-attach-input');
      if (inp) { try { inp.value = ''; } catch (e) { /* ignore */ } inp.click(); }
      return;
    }
    if (op === 'clear') {
      ui.attach = null; ui.attachRemoved = true; renderAttachPanel(kind);
      toast('已移除附件（' + (kind === 'req' ? '提报' : '保存') + '后生效）', 'info');
      return;
    }
    var a = ui.attach;
    if (!a || !a.result || a.source !== 'upload') return;
    var ids = attachFieldIds(kind), info = a.result;
    var respText = (info.responsibilities || []).join('\n');
    function setField(id, val, mode) {
      var el = id ? qs('#' + id) : null; if (!el || !val) return false;
      el.value = mode === 'append' ? (String(el.value || '').trim() ? String(el.value).replace(/\s+$/, '') + '\n' + val : val) : val;
      return true;
    }
    var done = '', label = '';
    if (op === 'fill-resp') { label = '岗位职责'; if (setField(ids.resp, respText, 'fill')) done = '已用附件内容替换岗位职责'; }
    else if (op === 'append-resp') { label = '岗位职责'; if (setField(ids.resp, respText, 'append')) done = '已把附件职责追加到末尾'; }
    else if (op === 'fill-req') { label = '任职要求'; if (setField(ids.req, info.requirements, 'fill')) done = '已用附件内容替换任职要求'; }
    else if (op === 'append-req') { label = '任职要求'; if (setField(ids.req, info.requirements, 'append')) done = '已把附件要求追加到末尾'; }
    else if (op === 'fill-bonus') { label = '加分项'; if (setField(ids.bonus, info.bonus, 'fill')) done = '已填入加分项'; }
    if (done) {
      if (a.applied.indexOf(label) < 0) a.applied.push(label);
      renderAttachPanel(kind);
      toast(done, 'success');
    }
  }

  function openRequisitionModal() {
    resetAttachState('req', null);
    var famOpts = JOB_FAMILIES.map(function (f) { return '<option value="' + f[0] + '">' + f[1] + '</option>'; }).join('');
    var priOpts = [['high', '高'], ['mid', '中（默认）'], ['low', '低']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === 'mid' ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('');
    var body = '<p class="modal-lead">填写用人需求并提报；提报后可在「需求提报单」里点击「一键转招聘项目」，自动生成招聘项目、人才画像与 JD 草稿。</p>' +
      '<div id="req-error" class="form-errors" hidden></div>' +
      '<div class="form-grid two">' +
      '<label class="field"><span>需求名称 / 岗位名称 *</span><input class="input" type="text" id="req-title" placeholder="如：大客户销售经理" maxlength="40"></label>' +
      '<label class="field"><span>岗位序列</span><select class="select" id="req-family">' + famOpts + '</select></label>' +
      '<label class="field"><span>所属部门 *</span><input class="input" type="text" id="req-dept" placeholder="如：通信事业部" maxlength="40"></label>' +
      '<label class="field"><span>职级</span><input class="input" type="text" id="req-level" placeholder="如：经理 / M2" maxlength="30"></label>' +
      '<label class="field"><span>需求人数 *</span><div class="input-affix"><input class="input" type="number" id="req-headcount" min="1" max="99" step="1" value="1"><span class="affix">人</span></div></label>' +
      '<label class="field"><span>优先级</span><select class="select" id="req-priority">' + priOpts + '</select></label>' +
      '<label class="field"><span>工作地点</span><input class="input" type="text" id="req-location" placeholder="如：北京" maxlength="30"></label>' +
      '<label class="field"><span>期望到岗</span><input class="input" type="date" id="req-date"></label>' +
      '<label class="field"><span>薪资范围</span><input class="input" type="text" id="req-salary" placeholder="选填，如：25-35K" maxlength="30"></label>' +
      '<label class="field"><span>提报人</span><input class="input" type="text" id="req-requester" placeholder="选填" maxlength="20"></label>' +
      '</div>' +
      '<div class="form-grid" style="margin-top:14px">' +
      '<label class="field"><span>岗位职责</span><textarea class="textarea" id="req-resp" rows="4" placeholder="每行一条职责，如：负责运营商大客户销售与招投标项目运作"></textarea></label>' +
      '<label class="field"><span>任职要求</span><textarea class="textarea" id="req-req" rows="4" placeholder="每行一条要求，如：本科及以上，5 年以上通信行业销售经验"></textarea></label>' +
      '</div>' +
      '<div class="attach-block" id="attach-block" data-attach-kind="req">' + attachPanelHtml('req') + '</div>' +
      '<p class="field-hint">可上传需求附件由规则解析关键词、职责与要求并回填；提报内容保存到云端数据表，团队成员共享；岗位职责与任职要求会带入生成的 JD 草稿。</p>';
    openModal({
      title: '提报招聘需求', size: 'lg', body: body,
      actions: [
        { label: '取消', kind: 'ghost' },
        { label: '提报需求', kind: 'primary', keepOpen: true, onClick: submitRequisitionForm }
      ]
    });
  }
  function submitRequisitionForm() {
    function v(id) { var el = qs('#' + id); return el ? String(el.value || '').trim() : ''; }
    var title = v('req-title'), dept = v('req-dept'), headcount = parseInt(v('req-headcount') || '0', 10);
    var errs = [];
    if (!title) errs.push('请填写需求名称 / 岗位名称');
    if (!dept) errs.push('请填写所属部门');
    if (!(headcount >= 1 && headcount <= 99)) errs.push('需求人数需为 1–99 的整数');
    if (errs.length) {
      var box = qs('#req-error');
      if (box) { box.hidden = false; box.innerHTML = '<div class="err-title">提报前请先修正</div><ul>' + errs.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>'; }
      return;
    }
    var now = new Date().toISOString();
    var req = {
      id: uid('req'), code: nextReqCode(), title: title, jobFamily: v('req-family') || 'other', dept: dept,
      level: v('req-level'), headcount: headcount, priority: v('req-priority') || 'mid',
      location: v('req-location'), salaryRange: v('req-salary'), expectDate: v('req-date'),
      reason: '', responsibilities: v('req-resp'), requirements: v('req-req'), requester: v('req-requester'),
      status: 'submitted', createdAt: now, convertedAt: '', projectId: ''
    };
    var attMeta = currentAttachmentMeta();
    if (attMeta) req.attachment = attMeta;
    state.requisitions.unshift(req);
    addLog('提报招聘需求', req.code + ' ' + req.title, dept + ' · 需求 ' + headcount + ' 人 · 优先级 ' + (PRIORITY_LABELS[req.priority] || '中') + (attMeta ? '；附件 ' + attMeta.name + '（关键词 ' + attMeta.keywords.length + ' 个）' : ''));
    persist(); closeModal();
    ui.projectsTab = 'requisitions'; ui.reqFilter = 'all';
    if (ui.view === 'projects') renderProjects(); else switchViewDirect('projects');
    renderSidebar();
    toast('招聘需求已提报，可点击「一键转招聘项目」', 'success');
  }
  function convertRequisition(reqId) {
    var req = requirementById(reqId); if (!req) return;
    if (req.status === 'converted' || req.projectId) { toast('该需求已转为招聘项目', 'info'); return; }
    var tpl = templateForRequisition(req);
    confirmDialog({
      title: '一键转招聘项目', confirmLabel: '生成项目 + 画像 + JD',
      html: '<p>将根据需求「<b>' + esc(req.title) + '</b>」（' + esc(req.dept) + ' · 需求 ' + req.headcount + ' 人）生成：</p>' +
        '<ul class="conv-list"><li><b>招聘项目</b>：编号自动生成，需求 ' + req.headcount + ' 人</li>' +
        '<li><b>人才画像</b>：按「' + esc(tpl.name) + '」模板生成，可继续调整门槛与关键词</li>' +
        '<li><b>JD 草稿</b>：带入岗位职责与任职要求，到 JD 管理页检查并发布</li></ul>' +
        '<p class="confirm-sub">生成后三者自动关联，需求状态变为「已转项目」，并自动切换到新画像。</p>',
      onConfirm: function () { doConvertRequisition(req); }
    });
  }
  function jdContentFromProfile(job) {
    var must = (job.keywords.must || []).map(function (k) { return String(k.text || '').trim(); }).filter(function (t) { return t && !/^re:/i.test(t); });
    var core = (job.keywords.core || []).map(function (k) { return String(k.text || '').trim(); }).filter(function (t) { return t && !/^re:/i.test(t); });
    var plus = (job.keywords.plus || []).map(function (k) { return String(k.text || '').trim(); }).filter(function (t) { return t && !/^re:/i.test(t); });
    var resp = [
      '负责' + (job.name || '该岗位') + '相关工作的规划与落地，对' + (core.slice(0, 2).join('、') || '业务结果') + '负责；',
      '围绕' + (must.slice(0, 3).join('、') || '岗位核心能力') + '推进重点项目，协调内外部资源并跟进闭环；',
      '持续复盘数据与流程，沉淀可复用的方法与标准。'
    ];
    var reqLines = [];
    if (job.gates && job.gates.education) reqLines.push('学历：' + job.gates.education + '及以上；');
    if (job.gates && Number(job.gates.minYears) > 0) reqLines.push('经验：' + job.gates.minYears + ' 年及以上相关工作经验；');
    if (must.length) reqLines.push('必备能力：' + must.join('、') + (Number(job.gates.mustMin) > 0 ? '（至少具备其中 ' + Math.min(Number(job.gates.mustMin), must.length) + ' 项）' : '') + '；');
    reqLines.push('良好的沟通协调与跨团队协作能力，结果导向。');
    return {
      title: job.name || '', dept: job.dept || '', level: job.level || '', location: '', employmentType: '全职',
      projectId: '', jobId: job.id, responsibilities: resp,
      requirements: reqLines.join('\n'),
      bonus: plus.length ? '有' + plus.join('、') + '等相关经验者优先。' : ''
    };
  }
  function makeJdDraft(req, project, job) {
    var seed = jdContentFromProfile(job);
    var respText = String(req.responsibilities || '').trim();
    var resp = respText ? respText.split(/\n+/).map(function (x) { return x.replace(/^\s*[-•·\d.、]+\s*/, '').trim(); }).filter(Boolean) : seed.responsibilities;
    var reqText = String(req.requirements || '').trim();
    return {
      title: req.title || job.name, dept: req.dept || job.dept || '', level: req.level || job.level || '',
      location: req.location || '', employmentType: '全职', projectId: project ? project.id : '', jobId: job ? job.id : '',
      responsibilities: resp, requirements: reqText || seed.requirements,
      bonus: seed.bonus || ''
    };
  }
  function doConvertRequisition(req) {
    var now = new Date().toISOString();
    var tpl = templateForRequisition(req);
    var existingNames = state.jobs.map(function (j) { return j.name; });
    var job = jobFromTemplate(tpl, existingNames, now);
    job.name = uniqueJobName(req.title || tpl.name, existingNames);
    job.dept = req.dept || job.dept;
    job.level = req.level || job.level;
    job.manager = job.manager || req.requester || '';
    state.jobs.push(job);
    var project = {
      id: uid('proj'), code: nextProjectCode(), name: req.title, requisitionId: req.id, jobId: job.id, jdId: '',
      headcount: Math.max(1, Number(req.headcount) || 1), status: 'active', priority: req.priority || 'mid',
      createdAt: now, targetDate: req.expectDate || '', note: req.location ? '工作地点：' + req.location : ''
    };
    var jdDraft = makeJdDraft(req, project, job);
    var jd = {
      id: uid('jd'), code: nextJdCode(), title: jdDraft.title, dept: jdDraft.dept, level: jdDraft.level, location: jdDraft.location,
      employmentType: jdDraft.employmentType, projectId: project.id, jobId: job.id, responsibilities: jdDraft.responsibilities,
      requirements: jdDraft.requirements, bonus: jdDraft.bonus, status: 'draft', source: 'requisition',
      createdAt: now, updatedAt: now, publishedAt: ''
    };
    if (req.attachment) jd.attachment = clone(req.attachment);
    project.jdId = jd.id;
    state.projects.unshift(project);
    state.jds.unshift(jd);
    req.status = 'converted'; req.convertedAt = now; req.projectId = project.id;
    state.activeJobId = job.id; draftJob = null;
    ui.projectsTab = 'projects'; ui.projFilter = 'all'; ui.poolFilter = 'all'; ui.poolStage = 'all'; ui.poolSearch = ''; ui.poolSort = 'score_desc';
    ui.reviewFilter = 'pending'; ui.reviewTag = 'all'; ui.importState.lastResult = null;
    addLog('需求转招聘项目', project.code + ' ' + project.name, '需求 ' + req.code + ' → 项目 ' + project.code + '；人才画像「' + job.name + '」（模板 ' + tpl.name + '）；JD 草稿 ' + jd.code);
    persist(); closeDrawer(); renderSidebar();
    if (ui.view === 'projects') renderProjects(); else switchViewDirect('projects');
    openModal({
      title: '已生成招聘项目', size: 'sm-lite',
      body: '<div class="conv-result"><div class="conv-ok">✓</div><p class="conv-lead">需求「<b>' + esc(req.title) + '</b>」已转为招聘项目：</p>' +
        '<ul class="conv-list"><li><b>招聘项目</b>：' + esc(project.code) + ' · 需求 ' + project.headcount + ' 人</li>' +
        '<li><b>人才画像</b>：' + esc(job.name) + '（基于「' + esc(tpl.name) + '」模板，已设为当前画像）</li>' +
        '<li><b>JD 草稿</b>：' + esc(jd.code) + '，到 JD 管理页检查完整度后发布</li></ul></div>',
      actions: [
        { label: '去完善 JD', kind: 'primary', onClick: function () { ui.jdFilter = 'all'; ui.jdSearch = ''; switchViewDirect('jd'); } },
        { label: '留在招聘项目', kind: 'ghost', onClick: function () { /* 已渲染 */ } }
      ]
    });
    toast('已转为招聘项目 ' + project.code + '，并生成人才画像与 JD 草稿', 'success');
  }
  function closeRequisition(id) {
    var r = requirementById(id); if (!r) return;
    confirmDialog({
      title: '关闭招聘需求', confirmLabel: '关闭需求',
      html: '<p>将需求「<b>' + esc(r.title) + '</b>」标记为已关闭？关闭后仍可重新打开，不会删除记录。</p>',
      onConfirm: function () { r.status = 'closed'; addLog('关闭招聘需求', r.code + ' ' + r.title, '需求关闭'); persist(); renderProjects(); renderSidebar(); toast('需求已关闭', 'success'); }
    });
  }
  function reopenRequisition(id) {
    var r = requirementById(id); if (!r) return;
    r.status = 'submitted'; addLog('重新打开招聘需求', r.code + ' ' + r.title, '恢复为已提报'); persist(); renderProjects(); renderSidebar(); toast('需求已重新打开', 'success');
  }
  function deleteRequisition(id) {
    var r = requirementById(id); if (!r) return;
    confirmDialog({
      title: '删除招聘需求', danger: true, confirmLabel: '删除需求',
      html: '<p>将删除需求提报单「<b>' + esc(r.code) + ' ' + esc(r.title) + '</b>」，<b>不可恢复</b>。</p>',
      onConfirm: function () {
        state.requisitions = state.requisitions.filter(function (x) { return x.id !== id; });
        addLog('删除招聘需求', r.code + ' ' + r.title, '删除需求提报单'); persist(); renderProjects(); renderSidebar(); toast('需求已删除', 'success');
      }
    });
  }
  function gotoProjectCard(id) {
    var p = projectById(id); if (!p) return;
    ui.projectsTab = 'projects'; ui.projFilter = 'all';
    switchViewDirect('projects');
    setTimeout(function () {
      var card = qs('.proj-card[data-project-id="' + id + '"]');
      if (card) {
        try { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { card.scrollIntoView(); }
        card.classList.add('flash');
        setTimeout(function () { card.classList.remove('flash'); }, 1600);
      }
    }, 80);
  }
  function gotoProfileForJob(id) {
    var job = jobById(id); if (!job) return;
    guardProceed(function () {
      if (id !== state.activeJobId) { state.activeJobId = id; draftJob = null; persist(); }
      switchViewDirect('profile');
    });
  }
  function gotoPoolForJob(id) {
    var job = jobById(id); if (!job) return;
    guardProceed(function () {
      if (id !== state.activeJobId) {
        state.activeJobId = id; draftJob = null;
        ui.poolFilter = 'all'; ui.poolStage = 'all'; ui.poolSearch = ''; ui.poolSort = 'score_desc';
        persist();
      }
      switchViewDirect('pool');
    });
  }
  function dashSearchTalent() {
    var input = qs('#dash-talent-search');
    ui.talentSearch = input ? String(input.value || '').trim() : '';
    ui.talentTag = 'all'; ui.talentGroup = 'all';
    switchViewDirect('talent');
    if (ui.talentSearch) toast('已在人才库搜索「' + ui.talentSearch + '」', 'info');
  }
  function editUserName() {
    var cur = (state.meta && state.meta.userName) || '';
    openModal({
      title: '修改看板称呼', size: 'sm-lite',
      body: '<p class="modal-lead">工作台问候语会显示这个名字，保存在云端工作台，团队成员共享。</p>' +
        '<label class="field"><span>称呼</span><input class="input" type="text" id="user-name-input" maxlength="16" value="' + esc(cur) + '" placeholder="如：小杜"></label>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '保存', kind: 'primary', keepOpen: true, onClick: function () {
            var el = qs('#user-name-input'); var v = el ? String(el.value || '').trim() : '';
            if (!state.meta || typeof state.meta !== 'object') state.meta = {};
            state.meta.userName = v;
            persist(); closeModal(); renderOverview();
            toast(v ? '称呼已改为「' + v + '」' : '已恢复默认称呼', 'success');
          }
        }
      ]
    });
    setTimeout(function () { var el = qs('#user-name-input'); if (el) { el.focus(); el.select(); } }, 40);
  }
  function openProject(id) {
    var p = projectById(id); if (!p) return;
    var job = jobById(p.jobId);
    if (job) { state.activeJobId = job.id; draftJob = null; ui.poolFilter = 'all'; ui.poolStage = 'all'; ui.poolSearch = ''; ui.poolSort = 'score_desc'; persist(); renderSidebar(); }
    switchViewDirect('pool');
    if (job) toast('已切换到项目「' + p.name + '」的候选人', 'info');
  }
  function updateProjectStatus(id, status) {
    var p = projectById(id); if (!p) return;
    p.status = status;
    var label = PROJECT_STATUS[status] || status;
    addLog('更新招聘项目', p.code + ' ' + p.name, '状态更新为「' + label + '」');
    persist(); renderProjects(); renderSidebar(); toast('项目已标记为「' + label + '」', 'success');
  }
  function deleteProject(id) {
    var p = projectById(id); if (!p) return;
    confirmDialog({
      title: '删除招聘项目', danger: true, confirmLabel: '删除项目',
      html: '<p>将删除招聘项目「<b>' + esc(p.code) + ' ' + esc(p.name) + '</b>」。</p><p class="confirm-sub">只删除项目记录，不会删除关联的人才画像、JD 与候选人；如需清理简历请到简历资源池操作。</p>',
      onConfirm: function () {
        state.projects = state.projects.filter(function (x) { return x.id !== id; });
        addLog('删除招聘项目', p.code + ' ' + p.name, '删除项目记录'); persist(); renderProjects(); renderSidebar(); toast('项目已删除', 'success');
      }
    });
  }

  /* ---------------- 视图三：JD 管理 ---------------- */

  function checkJd(jd) {
    var issues = [], score = 100;
    var profile = jd.jobId ? jobById(jd.jobId) : null;
    if (!jd.dept) { issues.push({ level: 'warn', text: '未填写所属部门' }); score -= 8; }
    if (!jd.location) { issues.push({ level: 'warn', text: '未填写工作地点' }); score -= 6; }
    if (!jd.responsibilities || jd.responsibilities.length < 3) { issues.push({ level: 'warn', text: '岗位职责少于 3 条，建议补充到 3–5 条' }); score -= 12; }
    if (!String(jd.requirements || '').trim()) { issues.push({ level: 'bad', text: '缺少任职要求' }); score -= 25; }
    if (!String(jd.bonus || '').trim()) { issues.push({ level: 'info', text: '未填写加分项（选填，写明更利于筛选对齐）' }); score -= 4; }
    if (!profile) issues.push({ level: 'warn', text: '未关联人才画像，发布后无法直接用于 AI 筛选' }), score -= 10;
    var full = [jd.title, (jd.responsibilities || []).join(' '), jd.requirements, jd.bonus].join(' ').toLowerCase();
    if (E.PROHIBITED_PATTERN.test([jd.title, (jd.responsibilities || []).join(' '), jd.requirements, jd.bonus].join(' '))) {
      issues.push({ level: 'bad', text: 'JD 中出现性别、年龄、婚育、籍贯等禁用维度词，请删除' }); score -= 20;
    }
    if (profile) {
      var must = (profile.keywords.must || []).map(function (k) { return String(k.text || '').trim(); }).filter(function (t) { return t && !/^re:/i.test(t); });
      var missing = must.filter(function (k) {
        var raw = (profile.keywords.must || []).filter(function (x) { return String(x.text || '').trim() === k; })[0] || {};
        var terms = [k].concat(raw.synonyms || []).map(function (s) { return String(s).toLowerCase(); });
        return !terms.some(function (t) { return t && full.indexOf(t) !== -1; });
      });
      if (must.length && missing.length) {
        issues.push({ level: 'warn', text: 'JD 未提到人才画像必备关键词：' + missing.join('、') });
        score -= Math.min(15, missing.length * 5);
      }
    }
    if (!jd.projectId) issues.push({ level: 'info', text: '未关联招聘项目' });
    var attKw = attachKwList(jd.attachment);
    if (attKw.length) {
      var missAtt = attKw.filter(function (k) { return String(k).toLowerCase() && full.indexOf(String(k).toLowerCase()) === -1; });
      if (missAtt.length) {
        issues.push({ level: 'warn', text: 'JD 正文尚未提及附件关键词：' + missAtt.slice(0, 5).join('、') + (missAtt.length > 5 ? ' 等 ' + missAtt.length + ' 个' : '') });
        score -= Math.min(9, missAtt.length * 3);
      }
    }
    return { score: Math.max(0, score), issues: issues };
  }
  function renderJd() {
    var counts = { all: state.jds.length, draft: 0, published: 0, closed: 0 };
    state.jds.forEach(function (j) { counts[j.status] = (counts[j.status] || 0) + 1; });
    viewEl.innerHTML = pageHead('03 / JD 管理', 'JD 管理', '集中维护职位描述（JD）：可手工新建或上传 JD 附件解析关键词，也可基于岗位 JD 生成对应的人才画像；发布前自动做完整度与合规检查。',
      '<button type="button" class="btn btn-ghost" data-action="new-jd">+ 新建 JD</button><button type="button" class="btn btn-primary" data-action="jd-to-profile">基于 JD 生成人才画像</button>') +
      '<section class="card">' +
      '<div class="jd-toolbar"><div class="filter-chips">' + [['all', '全部'], ['draft', '草稿'], ['published', '已发布'], ['closed', '已关闭']].map(function (d) {
        return '<button type="button" class="filter-chip' + (ui.jdFilter === d[0] ? ' active' : '') + '" data-jd-filter="' + d[0] + '">' + d[1] + '<em>' + (counts[d[0]] || 0) + '</em></button>';
      }).join('') + '</div>' +
      '<div class="search-box"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.2 4.2"/></svg><input class="input" type="text" id="jd-search" placeholder="搜索 JD 标题、编号或部门" value="' + esc(ui.jdSearch) + '" autocomplete="off"></div>' +
      '</div>' +
      '<div id="jd-list"></div>' +
      '</section>';
    renderJdList();
  }
  function filteredJds() {
    var q = String(ui.jdSearch || '').trim().toLowerCase();
    return state.jds.filter(function (j) {
      if (ui.jdFilter !== 'all' && j.status !== ui.jdFilter) return false;
      if (!q) return true;
      return [j.title, j.code, j.dept, j.location].join(' ').toLowerCase().indexOf(q) !== -1;
    }).sort(function (a, b) { return new Date(b.updatedAt) - new Date(a.updatedAt); });
  }
  function renderJdList() {
    var box = qs('#jd-list'); if (!box) return;
    var list = filteredJds();
    if (!list.length) {
      box.innerHTML = state.jds.length ? emptyNote('没有符合条件的 JD', '换个筛选条件或搜索词试试。') :
        '<div class="big-empty"><div class="big-empty-ico">' + ICONS.jd + '</div><b>还没有 JD</b><span>可以先粘贴或上传一份岗位 JD，让系统生成对应的人才画像；也可以新建空白 JD（弹窗内支持上传附件解析关键词）。</span><div class="big-empty-actions"><button type="button" class="btn btn-primary" data-action="jd-to-profile">基于 JD 生成人才画像</button><button type="button" class="btn btn-ghost" data-action="new-jd">新建空白 JD</button></div></div>';
      return;
    }
    box.innerHTML = '<div class="jd-grid">' + list.map(function (jd) {
      var chk = checkJd(jd);
      var proj = jd.projectId ? projectById(jd.projectId) : null;
      var profile = jd.jobId ? jobById(jd.jobId) : null;
      var stCls = jd.status === 'published' ? 'pill-pass' : jd.status === 'draft' ? 'pill-review' : 'pill-neutral';
      var scoreCls = chk.score >= 85 ? 'ok' : chk.score >= 65 ? 'warn' : 'bad';
      var badN = chk.issues.filter(function (i) { return i.level === 'bad'; }).length;
      var acts = '';
      if (jd.status === 'draft') acts += '<button type="button" class="btn btn-primary btn-sm" data-action="publish-jd" data-id="' + esc(jd.id) + '">发布</button>';
      if (jd.status === 'published') acts += '<button type="button" class="btn btn-ghost btn-sm" data-action="close-jd" data-id="' + esc(jd.id) + '" title="关闭后不再对外展示">关闭</button>';
      acts += '<button type="button" class="btn btn-soft btn-sm" data-action="jd-to-profile" data-id="' + esc(jd.id) + '" title="按该 JD 生成人才画像">生成画像</button>';
      acts += '<button type="button" class="btn btn-ghost btn-sm" data-action="edit-jd" data-id="' + esc(jd.id) + '">编辑</button>';
      acts += '<button type="button" class="btn btn-ghost btn-sm" data-action="preview-jd" data-id="' + esc(jd.id) + '">预览</button>';
      if (jd.status === 'closed') acts += '<button type="button" class="btn btn-ghost btn-sm danger-text" data-action="delete-jd" data-id="' + esc(jd.id) + '">删除</button>';
      return '<article class="card jd-card">' +
        '<div class="jd-card-top"><span class="jd-code">' + esc(jd.code) + '</span><span class="pill ' + stCls + '">' + JD_STATUS[jd.status] + '</span><span class="jd-score js-' + scoreCls + '">完整度 ' + chk.score + '%</span></div>' +
        '<h3 class="jd-title">' + esc(jd.title) + '</h3>' +
        '<div class="jd-meta">' + esc([jd.dept, jd.level, jd.location, jd.employmentType].filter(Boolean).join(' · ') || '部门与地点未填写') + '</div>' +
        '<div class="jd-links">' +
        (proj ? '<span class="link-chip static">项目 ' + esc(proj.code) + ' · ' + esc(proj.name) + '</span>' : '<span class="link-chip static muted">未关联招聘项目</span>') +
        (profile ? '<span class="link-chip static">画像 ' + esc(profile.name) + '</span>' : '<span class="link-chip static muted">未关联人才画像</span>') +
        '</div>' +
        (jd.attachment ? '<div class="jd-attach">' + attachmentBadgeHtml(jd.attachment) + '</div>' : '') +
        '<p class="jd-snippet">' + esc((jd.responsibilities || []).slice(0, 2).join('；') || '尚未填写岗位职责') + '</p>' +
        '<div class="jd-foot"><span class="jd-issues">' + (chk.issues.length ? (badN ? badN + ' 项需修正' : chk.issues.length + ' 条提醒') : '检查通过') + ' · 更新于 ' + fmtShort(jd.updatedAt) + '</span>' +
        '<div class="jd-actions">' + acts + '<button type="button" class="btn btn-ghost btn-sm" data-action="copy-jd" data-id="' + esc(jd.id) + '" title="复制为新草稿">复制</button></div></div>' +
        '</article>';
    }).join('') + '</div>' +
      '<p class="field-hint list-foot">完整度检查为本地规则检查（部门 / 地点 / 职责条数 / 任职要求 / 加分项 / 必备关键词覆盖 / 禁用维度词），不是大模型生成；发布时会拦截「需修正」项。</p>';
  }
  function openJdEditor(opts) {
    opts = opts || {};
    var editing = opts.id ? jdById(opts.id) : null;
    resetAttachState('jd', editing && editing.attachment ? editing.attachment : null);
    var seed;
    if (editing) seed = clone(editing);
    else if (opts.blank) {
      seed = { title: '', dept: '', level: '', location: '', employmentType: '全职', projectId: '', jobId: activeJob().id, responsibilities: [], requirements: '', bonus: '' };
    } else {
      var profile = opts.profileId ? jobById(opts.profileId) : activeJob();
      seed = jdContentFromProfile(profile || activeJob());
      if (!editing && opts.projectId) seed.projectId = opts.projectId;
    }
    ui.jdEditingId = editing ? editing.id : null;
    var projOpts = '<option value="">不关联项目</option>' + state.projects.map(function (p) {
      return '<option value="' + esc(p.id) + '"' + (seed.projectId === p.id ? ' selected' : '') + '>' + esc(p.code + ' · ' + p.name) + '</option>';
    }).join('');
    var jobOpts = '<option value="">不关联画像</option>' + state.jobs.map(function (j) {
      return '<option value="' + esc(j.id) + '"' + (seed.jobId === j.id ? ' selected' : '') + '>' + esc(j.name) + '</option>';
    }).join('');
    var typeOpts = ['全职', '兼职', '实习', '劳务'].map(function (t) { return '<option value="' + t + '"' + (seed.employmentType === t ? ' selected' : '') + '>' + t + '</option>'; }).join('');
    var body = (editing ? '' : '<p class="modal-lead">' + (opts.blank ? '从空白开始填写 JD；可点下方「按当前人才画像填入草稿」快速带入职责与要求，也可上传 JD 附件解析关键词并回填。' : '已按当前人才画像生成 JD 草稿：岗位职责与任职要求来自画像的门槛与关键词，可继续修改。') + '</p>') +
      (editing ? '' : '<div class="jd-editor-top"><span>没有现成 JD 内容？可先按当前人才画像「' + esc(activeJob().name) + '」填入一版草稿，再修改保存。</span><button type="button" class="btn btn-soft btn-sm" data-jdp-op="fill-profile">按当前人才画像填入草稿</button></div>') +
      '<div id="jd-form-error" class="form-errors" hidden></div>' +
      '<div class="form-grid two">' +
      '<label class="field"><span>JD 标题 / 岗位名称 *</span><input class="input" type="text" id="jd-title" value="' + esc(seed.title || '') + '" maxlength="40" placeholder="如：大客户销售经理"></label>' +
      '<label class="field"><span>所属部门</span><input class="input" type="text" id="jd-dept" value="' + esc(seed.dept || '') + '" maxlength="40" placeholder="如：通信事业部"></label>' +
      '<label class="field"><span>职级</span><input class="input" type="text" id="jd-level" value="' + esc(seed.level || '') + '" maxlength="30" placeholder="如：经理 / M2"></label>' +
      '<label class="field"><span>工作地点</span><input class="input" type="text" id="jd-location" value="' + esc(seed.location || '') + '" maxlength="30" placeholder="如：北京"></label>' +
      '<label class="field"><span>用工类型</span><select class="select" id="jd-type">' + typeOpts + '</select></label>' +
      '<label class="field"><span>关联人才画像（决定 AI 筛选标准）</span><select class="select" id="jd-profile">' + jobOpts + '</select></label>' +
      '<label class="field span-2"><span>关联招聘项目</span><select class="select" id="jd-project">' + projOpts + '</select></label>' +
      '</div>' +
      '<div class="form-grid" style="margin-top:14px">' +
      '<label class="field"><span>岗位职责 *（每行一条）</span><textarea class="textarea" id="jd-resp" rows="4" placeholder="每行一条职责">' + esc((seed.responsibilities || []).join('\n')) + '</textarea></label>' +
      '<label class="field"><span>任职要求 *</span><textarea class="textarea" id="jd-req" rows="4" placeholder="学历、经验、能力要求等">' + esc(seed.requirements || '') + '</textarea></label>' +
      '<label class="field"><span>加分项</span><textarea class="textarea" id="jd-bonus" rows="2" placeholder="选填">' + esc(seed.bonus || '') + '</textarea></label>' +
      '</div>' +
      '<div class="attach-block" id="attach-block" data-attach-kind="jd">' + attachPanelHtml('jd') + '</div>' +
      '<p class="field-hint">可上传 JD 附件由规则解析关键词、职责与要求并回填；保存后仍为草稿；在 JD 列表点「发布」前会再次做完整度与合规检查。提成、薪资等敏感信息建议不要写入对外 JD。</p>';
    openModal({
      title: editing ? '编辑 JD · ' + editing.code : (opts.blank ? '新建 JD' : '基于人才画像生成 JD'), size: 'lg', body: body,
      actions: [{ label: '取消', kind: 'ghost' }, { label: editing ? '保存修改' : '保存为草稿', kind: 'primary', keepOpen: true, onClick: submitJdForm }]
    });
  }
  function submitJdForm() {
    function v(id) { var el = qs('#' + id); return el ? String(el.value || '').trim() : ''; }
    var title = v('jd-title'), reqText = v('jd-req');
    var resp = v('jd-resp').split(/\n+/).map(function (x) { return x.replace(/^\s*[-•·\d.、]+\s*/, '').trim(); }).filter(Boolean);
    var errs = [];
    if (!title) errs.push('请填写 JD 标题 / 岗位名称');
    if (!resp.length) errs.push('请至少填写 1 条岗位职责（每行一条）');
    if (!reqText) errs.push('请填写任职要求');
    if (E.PROHIBITED_PATTERN.test([title, resp.join(' '), reqText, v('jd-bonus')].join(' '))) errs.push('JD 中含有性别、年龄、婚育、籍贯等禁用维度词，请删除后再保存');
    if (errs.length) {
      var box = qs('#jd-form-error');
      if (box) { box.hidden = false; box.innerHTML = '<div class="err-title">保存前请先修正</div><ul>' + errs.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>'; }
      return;
    }
    var now = new Date().toISOString();
    var projectId = v('jd-project'), jobId = v('jd-profile');
    var editing = ui.jdEditingId ? jdById(ui.jdEditingId) : null;
    var attMeta = currentAttachmentMeta();
    var attNote = attMeta ? '；附件 ' + attMeta.name + '（关键词 ' + attMeta.keywords.length + ' 个）' : '';
    var jd;
    if (editing) {
      editing.title = title; editing.dept = v('jd-dept'); editing.level = v('jd-level'); editing.location = v('jd-location');
      editing.employmentType = v('jd-type') || '全职'; editing.projectId = projectId; editing.jobId = jobId;
      editing.responsibilities = resp; editing.requirements = reqText; editing.bonus = v('jd-bonus'); editing.updatedAt = now;
      if (attMeta) editing.attachment = attMeta; else delete editing.attachment;
      jd = editing;
      addLog('编辑 JD', jd.code + ' ' + jd.title, '职责 ' + resp.length + ' 条；' + (jd.jobId ? '关联画像' : '未关联画像') + attNote);
    } else {
      jd = {
        id: uid('jd'), code: nextJdCode(), title: title, dept: v('jd-dept'), level: v('jd-level'), location: v('jd-location'),
        employmentType: v('jd-type') || '全职', projectId: projectId, jobId: jobId, responsibilities: resp,
        requirements: reqText, bonus: v('jd-bonus'), status: 'draft', source: 'manual', createdAt: now, updatedAt: now, publishedAt: ''
      };
      if (attMeta) jd.attachment = attMeta;
      state.jds.unshift(jd);
      addLog('新建 JD', jd.code + ' ' + jd.title, '来源：' + (jd.jobId ? '基于人才画像 / 手工编辑' : '手工新建') + attNote);
    }
    var proj = projectId ? projectById(projectId) : null;
    if (proj && !proj.jdId) proj.jdId = jd.id;
    persist(); closeModal(); ui.jdEditingId = null;
    var chk = checkJd(jd);
    renderSidebar();
    if (ui.view === 'jd') { ui.jdFilter = 'all'; renderJd(); } else renderCurrent();
    toast('JD 已保存（完整度 ' + chk.score + '%' + (chk.issues.length ? '，' + chk.issues.length + ' 条提醒' : '') + '）', 'success');
  }
  function renderJdPreviewHtml(jd) {
    var chk = checkJd(jd);
    var proj = jd.projectId ? projectById(jd.projectId) : null;
    var profile = jd.jobId ? jobById(jd.jobId) : null;
    var reqLines = String(jd.requirements || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
    return '<div class="jd-preview">' +
      '<div class="jp-head"><span class="jd-code">' + esc(jd.code) + '</span><span class="pill ' + (jd.status === 'published' ? 'pill-pass' : jd.status === 'draft' ? 'pill-review' : 'pill-neutral') + '">' + JD_STATUS[jd.status] + '</span>' + (jd.publishedAt ? '<span class="jp-date">发布于 ' + fmtDateTime(jd.publishedAt) + '</span>' : '') + '</div>' +
      '<h2 class="jp-title">' + esc(jd.title) + '</h2>' +
      '<div class="jp-meta">' + esc([jd.dept, jd.level, jd.location, jd.employmentType].filter(Boolean).join(' · ') || '部门与地点未填写') + '</div>' +
      '<div class="jp-links">' + (proj ? '<span class="link-chip static">项目 ' + esc(proj.code + ' · ' + proj.name) + '</span>' : '') + (profile ? '<span class="link-chip static">画像 ' + esc(profile.name) + '</span>' : '') + '</div>' +
      (jd.attachment ? '<div class="jp-attach">' + attachmentBadgeHtml(jd.attachment) + '</div>' : '') +
      '<h4>岗位职责</h4><ol class="jp-list">' + (jd.responsibilities || []).map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ol>' +
      '<h4>任职要求</h4><ul class="jp-list plain">' + reqLines.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul>' +
      (jd.bonus ? '<h4>加分项</h4><p class="jp-text">' + esc(jd.bonus) + '</p>' : '') +
      '<div class="jp-check"><b>规则检查：完整度 ' + chk.score + '%</b>' + (chk.issues.length ? '<ul>' + chk.issues.map(function (i) { return '<li class="ck-' + i.level + '">' + esc(i.text) + '</li>'; }).join('') + '</ul>' : '<span>未发现问题</span>') + '</div>' +
      '</div>';
  }
  function previewJd(id) {
    var jd = jdById(id); if (!jd) return;
    openModal({ title: 'JD 预览', size: 'lg', body: renderJdPreviewHtml(jd), actions: [{ label: '编辑', onClick: function () { openJdEditor({ id: jd.id }); } }, { label: '关闭', kind: 'ghost' }] });
  }
  function publishJd(id) {
    var jd = jdById(id); if (!jd) return;
    var chk = checkJd(jd);
    var bad = chk.issues.filter(function (i) { return i.level === 'bad'; });
    if (bad.length) { toast('发布前请先修正：' + bad[0].text, 'error'); openJdEditor({ id: id }); return; }
    var now = new Date().toISOString();
    jd.status = 'published'; jd.publishedAt = now; jd.updatedAt = now;
    addLog('发布 JD', jd.code + ' ' + jd.title, '完整度 ' + chk.score + '%' + (chk.issues.length ? '，' + chk.issues.length + ' 条提醒' : ''));
    persist(); renderJd(); renderSidebar(); toast('JD 已发布' + (chk.issues.length ? '（仍有 ' + chk.issues.length + ' 条提醒）' : ''), 'success');
  }
  function closeJd(id) {
    var jd = jdById(id); if (!jd) return;
    confirmDialog({
      title: '关闭 JD', confirmLabel: '关闭 JD',
      html: '<p>关闭后「<b>' + esc(jd.title) + '</b>」不再作为在招职位展示，可稍后编辑后重新发布。</p>',
      onConfirm: function () { jd.status = 'closed'; jd.updatedAt = new Date().toISOString(); addLog('关闭 JD', jd.code + ' ' + jd.title, 'JD 关闭'); persist(); renderJd(); renderSidebar(); toast('JD 已关闭', 'success'); }
    });
  }
  function copyJd(id) {
    var jd = jdById(id); if (!jd) return;
    var now = new Date().toISOString();
    var copy = clone(jd);
    copy.id = uid('jd'); copy.code = nextJdCode(); copy.title = jd.title + ' 副本'; copy.status = 'draft'; copy.createdAt = now; copy.updatedAt = now; copy.publishedAt = ''; copy.source = 'copy';
    state.jds.unshift(copy);
    addLog('复制 JD', copy.code + ' ' + copy.title, '来源 ' + jd.code); persist(); ui.jdFilter = 'all'; renderJd(); renderSidebar(); toast('已复制为新草稿 ' + copy.code, 'success');
  }
  function deleteJd(id) {
    var jd = jdById(id); if (!jd) return;
    confirmDialog({
      title: '删除 JD', danger: true, confirmLabel: '删除 JD',
      html: '<p>将删除 JD「<b>' + esc(jd.code) + ' ' + esc(jd.title) + '</b>」，不可恢复。关联的项目会解除 JD 关联。</p>',
      onConfirm: function () {
        state.jds = state.jds.filter(function (x) { return x.id !== id; });
        state.projects.forEach(function (p) { if (p.jdId === id) p.jdId = ''; });
        addLog('删除 JD', jd.code + ' ' + jd.title, '删除 JD'); persist(); renderJd(); renderSidebar(); toast('JD 已删除', 'success');
      }
    });
  }

  /* ---------------- 视图四：简历资源池（原候选人池） ---------------- */

  function filteredCandidates() {
    var list = activeCandidates();
    if (ui.poolStage !== 'all') list = list.filter(function (c) { return (STAGE_LABELS[c.stage] ? c.stage : 'imported') === ui.poolStage; });
    if (ui.poolFilter !== 'all') list = list.filter(function (c) { return c.analysis.conclusion === ui.poolFilter; });
    var q = String(ui.poolSearch || '').trim().toLowerCase();
    if (q) {
      list = list.filter(function (c) {
        if (String(c.name || '').toLowerCase().indexOf(q) !== -1) return true;
        if (String(c.fileName || '').toLowerCase().indexOf(q) !== -1) return true;
        if (String(STAGE_LABELS[c.stage] || '').indexOf(q) !== -1) return true;
        if (c.aiScreen && String(c.aiScreen.label || '').indexOf(q) !== -1) return true;
        if ((c.analysis.extracted.skills || []).some(function (s) { return String(s.tag).toLowerCase().indexOf(q) !== -1; })) return true;
        if (E.CONCLUSION_LABELS[c.analysis.conclusion].indexOf(q) !== -1) return true;
        return c.analysis.layers.some(function (l) { return l.hits.some(function (h) { return String(h.text).toLowerCase().indexOf(q) !== -1 || String(h.matchedTerm).toLowerCase().indexOf(q) !== -1; }); });
      });
    }
    var sorters = {
      score_desc: function (a, b) { return b.analysis.score - a.analysis.score; },
      score_asc: function (a, b) { return a.analysis.score - b.analysis.score; },
      time_desc: function (a, b) { return new Date(b.importedAt) - new Date(a.importedAt); },
      years_desc: function (a, b) { return (b.analysis.extracted.years == null ? -1 : b.analysis.extracted.years) - (a.analysis.extracted.years == null ? -1 : a.analysis.extracted.years); },
      tag_desc: function (a, b) {
        var ta = a.aiScreen ? a.aiScreen.tag : 'zz', tb = b.aiScreen ? b.aiScreen.tag : 'zz';
        var order = ['exact', 'high', 'partial', 'manual', 'low', 'none'];
        var ia = order.indexOf(ta), ib = order.indexOf(tb);
        if (ia === -1) ia = 9; if (ib === -1) ib = 9;
        if (ia !== ib) return ia - ib;
        return b.analysis.score - a.analysis.score;
      }
    };
    return list.slice().sort(sorters[ui.poolSort] || sorters.score_desc);
  }
  function gateCell(a) {
    var s = a.gateStats;
    if (!s || !s.total) return '<span class="muted">未设门槛</span>';
    var tip = a.gates.filter(function (g) { return g.status !== 'pass'; }).map(function (g) { return g.label + '：' + g.detail; }).join('；');
    if (s.failed > 0) return '<span class="gate-flag bad" title="' + esc(tip) + '">未通过 ' + s.failed + ' 项</span>';
    if (s.unknown > 0) return '<span class="gate-flag warn" title="' + esc(tip) + '">待核实 ' + s.unknown + ' 项</span>';
    return '<span class="gate-flag ok">全部通过</span>';
  }
  function decisionCell(c) {
    var d = c.decision || 'pending';
    if (d === 'pending') return '<span class="muted">—</span>';
    var cls = d === 'pass' ? 'pill-pass' : d === 'hold' ? 'pill-review' : 'pill-reject';
    return '<span class="pill ' + cls + '">' + E.DECISION_LABELS[d] + '</span>';
  }
  function renderPool() {
    viewEl.innerHTML = pageHead('04 / 简历资源池', '简历资源池', '上传 PDF / DOCX / TXT / 图片简历后自动解析姓名、年龄、学历、电话、邮箱、来源渠道并打技能标签，重复简历自动跳过；默认按匹配分从高到低排序；阶段流转全程可见：已导入 → 待筛选 → 人工复核 → 推荐中。',
      '<button type="button" class="btn btn-ghost" data-action="export-csv">导出当前列表 CSV</button><button type="button" class="btn btn-primary" data-goto="import">+ 批量导入</button>') +
      '<section class="card table-card">' +
      '<div class="pool-toolbar">' +
      '<div class="filter-chips" id="pool-stage-filters"></div>' +
      '<div class="pool-tools">' +
      '<div class="search-box"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.2 4.2"/></svg><input class="input" type="text" id="pool-search" placeholder="搜索姓名、文件名、技能标签或命中关键词" value="' + esc(ui.poolSearch) + '" autocomplete="off"></div>' +
      '<select class="select" id="pool-sort" title="排序方式">' +
      '<option value="score_desc"' + (ui.poolSort === 'score_desc' ? ' selected' : '') + '>匹配分从高到低（默认）</option>' +
      '<option value="tag_desc"' + (ui.poolSort === 'tag_desc' ? ' selected' : '') + '>匹配标签优先（精准 → 高度 → 部分 → 低 → 不匹配）</option>' +
      '<option value="score_asc"' + (ui.poolSort === 'score_asc' ? ' selected' : '') + '>匹配分从低到高</option>' +
      '<option value="time_desc"' + (ui.poolSort === 'time_desc' ? ' selected' : '') + '>最近导入优先</option>' +
      '<option value="years_desc"' + (ui.poolSort === 'years_desc' ? ' selected' : '') + '>工作年限从长到短</option>' +
      '</select>' +
      '</div>' +
      '</div>' +
      '<div class="filter-chips second-row" id="pool-filters"></div>' +
      '<div id="pool-stale"></div>' +
      '<div id="pool-table-wrap" class="table-wrap"></div><p class="scroll-hint" id="pool-scroll-hint" hidden>左右滑动表格，可查看阶段、匹配标签与人工复核列</p>' +
      '</section>';
    renderPoolFilters();
    renderPoolStale();
    renderPoolTable();
  }
  function renderPoolFilters() {
    var box = qs('#pool-stage-filters'); if (!box) return;
    var cands = activeCandidates();
    var stageCounts = { all: cands.length, imported: 0, queued: 0, review: 0, recommended: 0 };
    cands.forEach(function (c) { stageCounts[STAGE_LABELS[c.stage] ? c.stage : 'imported']++; });
    box.innerHTML = [['all', '全部阶段']].concat(STAGES.map(function (s) { return [s.id, s.label]; })).map(function (d) {
      return '<button type="button" class="filter-chip' + (ui.poolStage === d[0] ? ' active' : '') + '" data-pool-stage="' + d[0] + '">' + d[1] + '<em>' + (stageCounts[d[0]] || 0) + '</em></button>';
    }).join('');
    var box2 = qs('#pool-filters'); if (!box2) return;
    var counts = { all: cands.length, pass: 0, review: 0, reject: 0 };
    cands.forEach(function (c) { counts[c.analysis.conclusion]++; });
    box2.innerHTML = [['all', 'AI 结论：全部'], ['pass', '通过'], ['review', '复核'], ['reject', '不通过']].map(function (d) {
      return '<button type="button" class="filter-chip small' + (ui.poolFilter === d[0] ? ' active' : '') + '" data-pool-filter="' + d[0] + '">' + d[1] + '<em>' + counts[d[0]] + '</em></button>';
    }).join('');
  }
  function renderPoolStale() {
    var box = qs('#pool-stale'); if (!box) return;
    var job = activeJob();
    var stale = activeCandidates().filter(function (c) { return c.jobUpdatedAt !== job.updatedAt; });
    if (!stale.length || !activeCandidates().length) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="notice notice-amber inline-notice"><span class="notice-ico">!</span><div class="notice-body"><b>' + stale.length + ' 份结果基于旧版画像</b><span>重新评分会按当前画像重算分数、结论与匹配标签；已保存的人工复核记录与阶段保持不变。</span></div><button type="button" class="btn btn-amber btn-sm" data-action="rescore">重新评分</button></div>';
  }
  function renderPoolTable() {
    var wrap = qs('#pool-table-wrap'); if (!wrap) return;
    var all = activeCandidates();
    var hint0 = qs('#pool-scroll-hint'); if (hint0) hint0.hidden = true;
    if (!all.length) {
      wrap.innerHTML = '<div class="big-empty"><div class="big-empty-ico">' + ICONS.pool + '</div><b>简历资源池还是空的</b><span>导入简历后自动解析、去重并打技能标签；也可以先载入 4 份示例简历看看完整流程。</span><div class="big-empty-actions"><button type="button" class="btn btn-primary" data-goto="import">导入简历</button><button type="button" class="btn btn-ghost" data-action="load-samples">载入示例简历</button></div></div>';
      return;
    }
    var importedN = all.filter(function (c) { return c.stage === 'imported'; }).length;
    var list = filteredCandidates();
    if (!list.length) {
      wrap.innerHTML = '<div class="big-empty small"><b>没有符合筛选条件的候选人</b><span>换一个阶段、关键词，或清除筛选条件。</span><div class="big-empty-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="clear-pool-filters">清除筛选</button></div></div>';
      return;
    }
    var rows = list.map(function (c) {
      var a = c.analysis;
      var scoreW = Math.max(a.score > 0 ? 4 : 0, Math.min(100, a.score));
      var name = c.name || '未识别候选人';
      var meta = (SOURCE_LABELS[c.source] || c.source) + (c.source === 'paste' ? '' : ' · ' + c.fileName) + (c.source === 'sample' ? ' · 示例' : '');
      var tag = c.aiScreen ? c.aiScreen.tag : null;
      return '<tr class="pool-row" data-id="' + esc(c.id) + '" tabindex="0">' +
        '<td><div class="cand-cell"><span class="avatar">' + esc(name.charAt(0) === '未' ? '？' : name.charAt(0)) + '</span><div class="cand-info"><b>' + esc(name) + '</b><small title="' + esc(meta) + '">' + esc(meta) + '</small></div></div></td>' +
        '<td>' + stageVis(c) + '</td>' +
        '<td>' + matchTagPill(tag) + '</td>' +
        '<td><div class="score-cell"><b class="score-num ' + a.conclusion + '">' + fmtNum(a.score) + '</b><small class="score-sub">' + E.CONCLUSION_LABELS[a.conclusion] + '</small><span class="score-track"><i class="score-fill ' + a.conclusion + '" style="width:' + scoreW + '%"></i></span></div></td>' +
        '<td><div class="skill-cell">' + skillChips(a.extracted.skills, 3) + '</div></td>' +
        '<td>' + gateCell(a) + '</td>' +
        '<td>' + decisionCell(c) + '</td>' +
        '<td class="col-time">' + fmtShort(c.importedAt) + '</td>' +
        '<td class="col-arrow"><span class="arrow">→</span></td>' +
        '</tr>';
    }).join('');
    var hint = qs('#pool-scroll-hint'); if (hint) hint.hidden = false;
    wrap.innerHTML = '<table class="pool-table pool-table-v2"><thead><tr>' +
      '<th>候选人</th><th>阶段（已导入→待筛选→人工复核→推荐中）</th><th>匹配标签</th><th>匹配分</th><th>技能标签</th><th>硬门槛</th><th>人工复核</th><th>导入时间</th><th></th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="table-foot">共 ' + list.length + ' 条' + (list.length !== all.length ? '（在库 ' + all.length + ' 条）' : '') +
      (importedN ? ' · 有 ' + importedN + ' 份已导入简历尚未加入待筛选 <button type="button" class="link-btn" data-action="queue-all">全部加入待筛选</button>' : '') +
      ' · 点击任意一行查看证据链与阶段记录</div>';
  }
  function exportCSV() {
    var job = activeJob(), list = filteredCandidates();
    if (!list.length) { toast('当前列表没有可导出的候选人', 'info'); return; }
    var headers = ['姓名', '阶段', '匹配标签', '匹配分', 'AI结论', '人工复核', '复核备注', '硬门槛', '技能标签', '命中关键词数', '关键词总数', '工作年限', '最高学历', '年龄(不参与评分)', '手机(脱敏)', '邮箱(脱敏)', '风险与提示', '来源', '文件名', '导入时间', '岗位'];
    var q = function (v) { var s = String(v == null ? '' : v); return '"' + s.replace(/"/g, '""') + '"'; };
    var lines = [headers.map(q).join(',')];
    list.forEach(function (c) {
      var a = c.analysis;
      var risk = [];
      if (a.gateStats.failed > 0) risk.push('门槛未通过');
      if (a.gateStats.unknown > 0) risk.push('门槛待核实');
      if (a.exclusionHits && a.exclusionHits.length) risk.push('排除词：' + a.exclusionHits.map(function (h) { return h.text; }).join('/'));
      if (a.negated && a.negated.length) risk.push('否定表述未计入：' + a.negated.map(function (n) { return n.text; }).join('/'));
      lines.push([
        c.name, STAGE_LABELS[c.stage] || '已导入', c.aiScreen ? E.MATCH_TAG_LABELS[c.aiScreen.tag] : '未筛选', fmtNum(a.score), E.CONCLUSION_LABELS[a.conclusion],
        E.DECISION_LABELS[c.decision || 'pending'], c.decisionNote || '',
        gateCell(a).replace(/<[^>]+>/g, ''), (a.extracted.skills || []).map(function (s) { return s.tag; }).join('/'), a.hitCount, a.keywordCount,
        a.extracted.years == null ? '未写明' : a.extracted.years + ' 年',
        a.extracted.education ? a.extracted.education.label : '未提及',
        a.extracted.age == null ? '未识别' : a.extracted.age + ' 岁',
        E.maskPhone(a.extracted.phone), E.maskEmail(a.extracted.email), risk.join('；'),
        SOURCE_LABELS[c.source] || c.source, c.fileName, fmtDateTime(c.importedAt), job.name
      ].map(q).join(','));
    });
    downloadText('\uFEFF' + lines.join('\r\n'), '简历资源池_' + safeFileName(job.name) + '_' + stamp() + '.csv', 'text/csv');
    addLog('导出简历资源池 CSV', job.name, '导出 ' + list.length + ' 条（已脱敏，不含简历原文）');
    persist();
    toast('已导出 ' + list.length + ' 条候选人（已脱敏，不含简历原文）', 'success');
  }
  function rescoreActiveJob() {
    var job = activeJob(), stale = activeCandidates().filter(function (c) { return c.jobUpdatedAt !== job.updatedAt; });
    if (!stale.length) { toast('所有候选人结果已是最新', 'info'); return; }
    stale.forEach(function (c) {
      c.analysis = E.analyzeResume(c.rawText, job, { fileName: c.fileName });
      c.jobUpdatedAt = job.updatedAt;
      if (c.aiScreen) {
        var tag = E.matchTag(c.analysis);
        c.aiScreen = { at: new Date().toISOString(), tag: tag, label: E.MATCH_TAG_LABELS[tag], score: c.analysis.score, conclusion: c.analysis.conclusion, checklist: E.buildChecklist(c.analysis, job), profileUpdatedAt: job.updatedAt, engineVersion: E.version };
        depositTalent(c, job);
      }
    });
    addLog('重新评分', job.name, '按当前画像重算 ' + stale.length + ' 份候选人' + (stale.some(function (c) { return c.aiScreen; }) ? '（已筛选者同步更新匹配标签与人才库）' : ''));
    persist();
    if (ui.view === 'pool') { renderPoolTable(); renderPoolStale(); renderPoolFilters(); }
    else if (ui.view === 'overview') renderOverview();
    else if (ui.view === 'audit') renderAudit();
    else if (ui.view === 'profile' || ui.view === 'import') { /* 保持草稿 */ }
    else renderCurrent();
    if (ui.drawerId) { var dc = candidateById(ui.drawerId); if (dc) drawerEl.innerHTML = drawerHtml(dc); }
    renderSidebar();
    toast('已按当前画像重新评分 ' + stale.length + ' 份候选人', 'success');
  }
  function queueAllImported() {
    var list = activeCandidates().filter(function (c) { return c.stage === 'imported'; });
    if (!list.length) { toast('没有处于「已导入」阶段的简历', 'info'); return; }
    var now = new Date().toISOString();
    list.forEach(function (c) { pushStage(c, 'queued', '加入 AI 筛选队列'); });
    addLog('加入待筛选队列', activeJob().name, '共 ' + list.length + ' 份已导入简历进入待筛选');
    persist(); renderSidebar(); renderCurrent();
    toast('已将 ' + list.length + ' 份简历加入待筛选队列', 'success');
  }
  function queueCandidate(c) {
    if (!c || c.stage !== 'imported') return;
    pushStage(c, 'queued', '加入 AI 筛选队列');
    addLog('加入待筛选队列', c.name, '单份加入'); persist(); renderSidebar(); refreshUnderDrawer();
    if (ui.drawerId) drawerEl.innerHTML = drawerHtml(c);
    toast('已加入待筛选队列', 'success');
  }

  /* ---------------- 视图五：AI 筛选中心 ---------------- */

  function runAiScreening() {
    var job = activeJob();
    var queued = activeCandidates().filter(function (c) { return c.stage === 'queued'; });
    if (!queued.length) { toast('当前没有待筛选的简历：先把已导入简历加入待筛选队列', 'info'); return; }
    var counts = {};
    E.MATCH_TAGS.forEach(function (t) { counts[t.id] = 0; });
    queued.forEach(function (c) { screenCandidate(c, job, 'AI 筛选完成'); counts[E.matchTag(c.analysis)]++; });
    addLog('AI 筛选', job.name, '按人才画像逐条盘点 ' + queued.length + ' 份；' + E.MATCH_TAGS.filter(function (t) { return counts[t.id]; }).map(function (t) { return t.label + ' ' + counts[t.id]; }).join(' · ') + '；自动沉淀人才库');
    persist(); renderSidebar(); ui.aiExpanded = null;
    if (ui.view === 'ai') renderAi(); else renderCurrent();
    var parts = E.MATCH_TAGS.filter(function (t) { return counts[t.id]; }).map(function (t) { return t.label + ' ' + counts[t.id]; }).join(' · ');
    toast('AI 筛选完成：' + queued.length + ' 份（' + parts + '），已自动沉淀到人才库', 'success');
  }
  function rescreenStale() {
    var job = activeJob();
    var stale = activeCandidates().filter(function (c) { return c.aiScreen && c.aiScreen.profileUpdatedAt !== job.updatedAt; });
    if (!stale.length) { toast('已筛选结果都与当前画像一致', 'info'); return; }
    stale.forEach(function (c) {
      screenCandidate(c, job, '画像更新后重新盘点');
    });
    addLog('重新 AI 盘点', job.name, '按新版画像重新盘点 ' + stale.length + ' 份，并更新人才库标注');
    persist(); renderSidebar(); if (ui.view === 'ai') renderAi(); else renderCurrent();
    toast('已按新版画像重新盘点 ' + stale.length + ' 份', 'success');
  }
  function screenOne(c) {
    if (!c) return;
    var job = jobById(c.jobId) || activeJob();
    screenCandidate(c, job, '单份 AI 筛选完成');
    addLog('AI 筛选', c.name + ' · ' + job.name, '单份盘点：' + E.MATCH_TAG_LABELS[c.aiScreen.tag] + '（' + fmtNum(c.aiScreen.score) + ' 分），自动沉淀人才库');
    persist(); renderSidebar();
    if (ui.view === 'ai') renderAi();
    if (ui.drawerId) drawerEl.innerHTML = drawerHtml(c);
    refreshUnderDrawer();
    toast('已完成单份筛选：' + E.MATCH_TAG_LABELS[c.aiScreen.tag], 'success');
  }
  function toggleAiCard(id) {
    if (!id) return;
    ui.aiExpanded = ui.aiExpanded === id ? null : id;
    if (ui.view === 'ai') renderAi();
  }
  function renderAi() {
    var job = activeJob(), th = E.normalizeThresholds(job.thresholds), cands = activeCandidates();
    var imported = cands.filter(function (c) { return c.stage === 'imported'; });
    var queued = cands.filter(function (c) { return c.stage === 'queued'; });
    var screened = cands.filter(function (c) { return !!c.aiScreen; });
    var stale = screened.filter(function (c) { return c.aiScreen.profileUpdatedAt !== job.updatedAt; });
    var tagCounts = {};
    E.MATCH_TAGS.forEach(function (t) { tagCounts[t.id] = 0; });
    screened.forEach(function (c) { tagCounts[c.aiScreen.tag] = (tagCounts[c.aiScreen.tag] || 0) + 1; });
    var order = E.MATCH_TAGS.map(function (t) { return t.id; });

    var standardHtml = '<section class="card ai-standard">' +
      '<div class="card-head"><div><h3>人才画像标准 · ' + esc(job.name) + '</h3><p>AI 筛选会逐条对照以下标准盘点每位候选人；所有结论都带原文证据，可在候选人档案中复核。</p></div><button type="button" class="btn btn-ghost btn-sm" data-goto="profile">调整人才画像</button></div>' +
      '<div class="std-grid">' +
      '<div class="std-block"><div class="std-label">硬门槛（一票否决）</div><div class="chip-row">' + gateChips(job) + '<span class="chip amber">通过线 ' + th.pass + ' · 复核线 ' + th.review + '</span></div></div>' +
      '<div class="std-block"><div class="std-label">五层关键词（' + countKeywords(job) + ' 个）</div><div class="layer-counts">' + E.LAYERS.map(function (l) {
        var c = (job.keywords[l.id] || []).filter(function (k) { return k && String(k.text || '').trim(); }).length;
        return '<span class="layer-count"><i class="dot layer-' + l.id + '"></i>' + l.name + ' <b>' + c + '</b></span>';
      }).join('') + '</div></div>' +
      '<div class="std-block"><div class="std-label">排除词（' + (job.exclude || []).length + ' 条）</div><div class="ex-chips">' + ((job.exclude || []).length ? job.exclude.map(function (x) { return '<span class="chip warn">' + esc(String(x).replace(/^re:/i, '正则 ')) + '</span>'; }).join('') : '<span class="muted">未设置排除词</span>') + '</div></div>' +
      '<div class="std-block"><div class="std-label">匹配标签区间</div><div class="mtag-legend">' + E.MATCH_TAGS.map(function (t) { return '<span class="mtag mtag-' + t.id + '" title="' + esc(t.desc) + '">' + t.label + '</span>'; }).join('') + '</div>' +
      '<p class="field-hint">精准 ≥ 90 · 高度 ≥ 80 · 部分 ≥ 60 · 低 45–59 · 不匹配 < 45 或硬门槛未通过 · 门槛待核实 / 命中排除词 / 存在否定表述 → 待人工复筛</p></div>' +
      '</div></section>';

    var queueHtml = '<section class="card ai-queue">' +
      '<div class="ai-queue-stats">' +
      '<div class="ai-q"><b>' + imported.length + '</b><span>已导入 · 待加入队列</span></div>' +
      '<div class="ai-q"><b>' + queued.length + '</b><span>待筛选 · 等待 AI 盘点</span></div>' +
      '<div class="ai-q"><b>' + screened.length + '</b><span>已盘点 · 已标注并沉淀</span></div>' +
      '<div class="ai-q"><b>' + tagCounts.manual + '</b><span>其中待人工复筛</span></div>' +
      '</div>' +
      '<div class="ai-actions">' +
      '<button type="button" class="btn btn-ghost" data-action="queue-all"' + (imported.length ? '' : ' disabled') + '>全部已导入加入待筛选' + (imported.length ? '（' + imported.length + '）' : '') + '</button>' +
      '<button type="button" class="btn btn-primary" data-action="screen-all"' + (queued.length ? '' : ' disabled') + '>开始 AI 筛选' + (queued.length ? '（' + queued.length + ' 份）' : '') + '</button>' +
      (stale.length ? '<button type="button" class="btn btn-amber" data-action="rescreen-stale">画像已更新 · 重新盘点 ' + stale.length + ' 份</button>' : '') +
      '<span class="field-hint">筛选完成后自动沉淀至人才库，并按匹配标签进入人工复核。</span>' +
      '</div>' +
      (!queued.length && imported.length ? '<div class="notice notice-amber inline-notice"><span class="notice-ico">!</span><div class="notice-body"><b>有 ' + imported.length + ' 份已导入简历尚未进入筛选队列</b><span>先点「全部已导入加入待筛选」，再开始 AI 筛选。</span></div></div>' : '') +
      '</section>';

    var resultHtml;
    if (!screened.length) {
      resultHtml = '<section class="card">' + emptyNote('还没有 AI 筛选结果', '流程：简历导入（已导入）→ 全部加入待筛选 → 开始 AI 筛选。系统会逐条对照人才画像盘点学历、年限、必备技能、关键词覆盖、排除词与风险项，给出匹配标签并把结果沉淀到人才库。') + '</section>';
    } else {
      var sorted = screened.slice().sort(function (a, b) {
        var ta = order.indexOf(a.aiScreen.tag), tb = order.indexOf(b.aiScreen.tag);
        if (ta !== tb) return ta - tb;
        return b.aiScreen.score - a.aiScreen.score;
      });
      resultHtml = '<section class="card">' +
        '<div class="card-head"><div><h3>逐条盘点结果</h3><p>按匹配标签分组排序：精准 → 高度 → 部分 → 待人工复筛 → 低匹配 → 不匹配；每位候选人都展示对照人才画像的 6 项盘点。</p></div><span class="card-tag">已盘点 ' + screened.length + ' 份</span></div>' +
        '<div class="ai-dist">' + E.MATCH_TAGS.map(function (t) {
          return '<div class="ai-dist-item"><span class="mtag mtag-' + t.id + '">' + t.label + '</span><b>' + (tagCounts[t.id] || 0) + '</b></div>';
        }).join('') + '</div>' +
        '<div class="ai-result-list">' + sorted.map(function (c) {
          var a = c.analysis, sc = c.aiScreen;
          var open = ui.aiExpanded === c.id;
          return '<article class="ai-card' + (open ? ' open' : '') + '" data-ai-id="' + esc(c.id) + '" tabindex="0">' +
            '<div class="ai-card-head">' +
            '<span class="avatar">' + esc((c.name || '？').charAt(0)) + '</span>' +
            '<div class="ai-card-main"><b>' + esc(c.name) + '</b><small>' + esc((a.extracted.education ? a.extracted.education.label : '学历未提及') + ' · ' + (a.extracted.years == null ? '年限未写明' : a.extracted.years + ' 年经验') + ' · 导入于 ' + fmtShort(c.importedAt)) + '</small></div>' +
            '<div class="ai-card-side">' + matchTagPill(sc.tag) + '<b class="ai-score">' + fmtNum(sc.score) + '</b>' + stagePill(c) + '</div>' +
            '<div class="ai-card-acts"><button type="button" class="btn btn-ghost btn-sm" data-view-candidate="' + esc(c.id) + '">查看档案</button><button type="button" class="link-btn" data-action="toggle-ai-card" data-id="' + esc(c.id) + '">' + (open ? '收起盘点' : '展开盘点') + '</button></div>' +
            '</div>' +
            (open ? checklistHtml(sc.checklist) + explainHtml(a, job, true) +
              '<div class="ai-card-foot"><span>筛选于 ' + fmtDateTime(sc.at) + ' · 引擎 v' + esc(sc.engineVersion || E.version) + ' · 画像更新于 ' + fmtDateTime(sc.profileUpdatedAt) + (sc.profileUpdatedAt !== job.updatedAt ? '（画像已更新，建议重新盘点）' : '') + '</span><span class="ai-deposited">✓ 已沉淀人才库' + (talentFor(c.id) ? '' : '') + '</span></div>' : '') +
            '</article>';
        }).join('') + '</div>' +
        '</section>';
    }

    viewEl.innerHTML = pageHead('05 / AI 筛选中心', 'AI 筛选中心', '按当前人才画像的五层标准与硬门槛，对「待筛选」候选人逐条盘点：学历、工作年限、必备技能、关键词覆盖、排除词、风险项。执行者为本地规则引擎（非大模型），结果可解释、可复核；筛选完成后自动沉淀到人才库。',
      '<button type="button" class="btn btn-ghost" data-goto="talent">查看人才库</button>') +
      standardHtml + queueHtml + resultHtml;
  }

  /* ---------------- 视图六：人工复核 ---------------- */

  function renderReview() {
    var job = activeJob();
    /* 复核范围：处于「人工复核」的候选人，以及复核通过后进入「推荐中」的候选人（便于回看已处理结论） */
    var cands = activeCandidates().filter(function (c) { return c.stage === 'review' || c.stage === 'recommended'; });
    var tagCounts = { all: cands.length };
    E.MATCH_TAGS.forEach(function (t) { tagCounts[t.id] = 0; });
    cands.forEach(function (c) { var tg = c.aiScreen ? c.aiScreen.tag : 'manual'; tagCounts[tg] = (tagCounts[tg] || 0) + 1; });
    var pending = cands.filter(function (c) { return (c.decision || 'pending') === 'pending'; });
    var done = cands.filter(function (c) { return (c.decision || 'pending') !== 'pending'; });
    var base = ui.reviewFilter === 'done' ? done : ui.reviewFilter === 'all' ? cands : pending;
    var list = base.filter(function (c) { return ui.reviewTag === 'all' || (c.aiScreen ? c.aiScreen.tag : 'manual') === ui.reviewTag; });
    list = list.slice().sort(function (a, b) { return (b.aiScreen ? b.aiScreen.score : b.analysis.score) - (a.aiScreen ? a.aiScreen.score : a.analysis.score); });
    var recN = activeCandidates().filter(function (c) { return c.stage === 'recommended'; }).length;

    var filterHtml = '<div class="review-toolbar card">' +
      '<div class="filter-chips">' + [['pending', '待处理', pending.length], ['done', '已处理', done.length], ['all', '全部', cands.length]].map(function (d) {
        return '<button type="button" class="filter-chip' + (ui.reviewFilter === d[0] ? ' active' : '') + '" data-review-filter="' + d[0] + '">' + d[1] + '<em>' + d[2] + '</em></button>';
      }).join('') + '</div>' +
      '<div class="filter-chips second-row">' + [['all', '全部标签']].concat(E.MATCH_TAGS.map(function (t) { return [t.id, t.label]; })).map(function (d) {
        return '<button type="button" class="filter-chip small' + (ui.reviewTag === d[0] ? ' active' : '') + '" data-review-tag="' + d[0] + '">' + d[1] + '<em>' + (tagCounts[d[0]] || 0) + '</em></button>';
      }).join('') + '</div>' +
      '</div>';

    var listHtml;
    if (!cands.length) {
      listHtml = '<section class="card"><div class="big-empty"><div class="big-empty-ico">' + ICONS.review + '</div><b>没有待人工复核的候选人</b><span>候选人在 AI 筛选中心完成逐条盘点后会进入这里。复核确认通过即进入「推荐中」。</span><div class="big-empty-actions"><button type="button" class="btn btn-primary" data-goto="ai">去 AI 筛选中心</button>' +
        (recN ? '<button type="button" class="btn btn-ghost" data-goto="pool">推荐中已有 ' + recN + ' 人</button>' : '') + '</div></div></section>';
    } else if (!list.length) {
      listHtml = '<section class="card">' + emptyNote('当前筛选下没有候选人', '切换上方的处理状态或匹配标签查看其他候选人。') + '</section>';
    } else {
      listHtml = '<div class="review-list">' + list.map(function (c) {
        var a = c.analysis, sc = c.aiScreen;
        var tag = sc ? sc.tag : 'manual';
        var chk = sc ? sc.checklist : [];
        return '<article class="card review-card">' +
          '<div class="review-head">' +
          '<span class="avatar">' + esc((c.name || '？').charAt(0)) + '</span>' +
          '<div class="review-main"><b>' + esc(c.name) + '</b><small>' + esc((a.extracted.education ? a.extracted.education.label : '学历未提及') + ' · ' + (a.extracted.years == null ? '年限未写明' : a.extracted.years + ' 年经验') + ' · 导入于 ' + fmtShort(c.importedAt)) + '</small>' +
          '<div class="review-tags">' + matchTagPill(tag) + '<span class="review-score">' + fmtNum(a.score) + ' 分</span>' + conclusionPill(a.conclusion) + decisionCell(c) + '</div></div>' +
          '<div class="review-acts"><button type="button" class="btn btn-soft btn-sm" data-view-candidate="' + esc(c.id) + '">查看证据并复核</button>' +
          (c.decision === 'pass' ? '' : '<button type="button" class="btn btn-ghost btn-sm" data-action="quick-pass" data-id="' + esc(c.id) + '">确认通过 → 推荐中</button>') +
          (c.decision === 'reject' ? '' : '<button type="button" class="btn btn-ghost btn-sm danger-text" data-action="quick-reject" data-id="' + esc(c.id) + '">确认淘汰</button>') +
          '</div>' +
          '</div>' +
          (chk.length ? checklistHtml(chk, true) : '<p class="muted-note">此记录尚未经过 AI 筛选（可能由旧版本迁移）。可在档案抽屉里点击「立即 AI 筛选」。</p>') +
          (c.decisionNote ? '<p class="review-note">复核备注：' + esc(c.decisionNote) + '</p>' : '') +
          '</article>';
      }).join('') + '</div>' +
        '<p class="field-hint list-foot">确认通过后候选人进入「推荐中」并写入操作日志；确认淘汰不会删除简历，候选人仍保留在资源池（人工复核阶段）。</p>';
    }
    viewEl.innerHTML = pageHead('06 / 人工复核', '人工复核', 'AI 只给出标注与证据，最终是否推荐由 HR 确认。逐份查看五层证据与盘点清单，记录结论与备注。',
      '<button type="button" class="btn btn-ghost" data-goto="pool">查看全部简历</button>') +
      filterHtml + listHtml;
  }
  function quickDecision(id, decision) {
    var c = candidateById(id); if (!c) return;
    var prev = c.decision || 'pending';
    c.decision = decision; c.decisionAt = new Date().toISOString();
    var moved = '';
    if (decision === 'pass') {
      if (pushStage(c, 'recommended', '人工复核确认通过，进入推荐流程')) moved = '，已进入「推荐中」';
    } else if (prev === 'pass' && (decision === 'hold' || decision === 'reject')) {
      if (pushStage(c, 'review', '人工复核修改结论为「' + E.DECISION_LABELS[decision] + '」，退回人工复核')) moved = '，已退回「人工复核」';
    }
    addLog('人工复核', c.name, E.DECISION_LABELS[decision] + (moved ? '（' + moved.replace('，', '') + '）' : ''));
    persist(); renderSidebar();
    if (ui.view === 'review') renderReview();
    else if (ui.view === 'talent') renderTalent();
    else if (ui.view === 'pool') { renderPoolFilters(); renderPoolTable(); renderPoolStale(); }
    else if (ui.view !== 'profile' && ui.view !== 'import') renderCurrent();
    if (ui.drawerId === c.id) { ui.drawerDecision = c.decision; drawerEl.innerHTML = drawerHtml(c); }
    toast('已记录：' + E.DECISION_LABELS[decision] + moved, 'success');
  }

  /* ---------------- 视图七：人才库 ---------------- */

  function filteredTalents() {
    var tag = ui.talentTag, q = String(ui.talentSearch || '').trim().toLowerCase();
    var list = state.talents.filter(function (t) {
      if (tag !== 'all' && t.tag !== tag) return false;
      if (!q) return true;
      return [t.name, t.jobName, t.channel || '', (t.skills || []).join(' ')].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    var sorters = {
      score_desc: function (a, b) { return (Number(b.score) || 0) - (Number(a.score) || 0); },
      score_asc: function (a, b) { return (Number(a.score) || 0) - (Number(b.score) || 0); },
      updated_desc: function (a, b) { return new Date(b.updatedAt || b.depositedAt) - new Date(a.updatedAt || a.depositedAt); }
    };
    return list.sort(sorters[ui.talentSort] || sorters.score_desc);
  }
  function renderTalent() {
    var all = state.talents;
    var tagCounts = { all: all.length };
    E.MATCH_TAGS.forEach(function (t) { tagCounts[t.id] = 0; });
    all.forEach(function (t) { tagCounts[t.tag] = (tagCounts[t.tag] || 0) + 1; });
    var monthN = all.filter(function (t) { return inThisMonth(t.depositedAt); }).length;
    var strongN = (tagCounts.exact || 0) + (tagCounts.high || 0);
    var avg = all.length ? round1(all.reduce(function (s, t) { return s + (Number(t.score) || 0); }, 0) / all.length) : 0;
    var curJob = activeJob();
    var staleN = all.filter(function (t) { return t.jobId === curJob.id && t.profileUpdatedAt !== curJob.updatedAt; }).length;

    var statHtml = '<section class="kpi-grid talent-kpis">' +
      '<div class="card kpi"><span class="kpi-label">人才总数</span><b class="kpi-value">' + all.length + '</b><span class="kpi-note">来自 ' + new Set(all.map(function (t) { return t.jobId; })).size + ' 个人才画像</span></div>' +
      '<div class="card kpi kpi-pass"><span class="kpi-label">本月沉淀</span><b class="kpi-value">' + monthN + '</b><span class="kpi-note">AI 筛选完成后自动入库</span></div>' +
      '<div class="card kpi"><span class="kpi-label">精准 + 高度</span><b class="kpi-value">' + strongN + '</b><span class="kpi-note">占人才库 ' + (all.length ? Math.round(strongN / all.length * 100) : 0) + '%</span></div>' +
      '<div class="card kpi"><span class="kpi-label">平均匹配分</span><b class="kpi-value">' + fmtNum(avg) + '</b><span class="kpi-note">按沉淀时的画像评分</span></div>' +
      '</section>';

    var toolbar = '<section class="card">' +
      '<div class="pool-toolbar"><div class="filter-chips">' + [['all', '全部']].concat(E.MATCH_TAGS.map(function (t) { return [t.id, t.label]; })).map(function (d) {
        return '<button type="button" class="filter-chip' + (ui.talentTag === d[0] ? ' active' : '') + '" data-talent-tag="' + d[0] + '">' + d[1] + '<em>' + (tagCounts[d[0]] || 0) + '</em></button>';
      }).join('') + '</div>' +
      '<div class="pool-tools"><div class="search-box"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.2 4.2"/></svg><input class="input" type="text" id="talent-search" placeholder="搜索姓名、渠道、技能标签或来源岗位" value="' + esc(ui.talentSearch) + '" autocomplete="off"></div>' +
      '<select class="select" id="talent-sort" title="排序方式">' +
      '<option value="score_desc"' + (ui.talentSort === 'score_desc' ? ' selected' : '') + '>匹配分从高到低（默认）</option>' +
      '<option value="score_asc"' + (ui.talentSort === 'score_asc' ? ' selected' : '') + '>匹配分从低到高</option>' +
      '<option value="updated_desc"' + (ui.talentSort === 'updated_desc' ? ' selected' : '') + '>最近沉淀优先</option>' +
      '</select></div></div>' +
      (staleN ? '<div class="notice notice-amber inline-notice talent-stale"><span class="notice-ico">!</span><div class="notice-body"><b>有 ' + staleN + ' 条人才沉淀基于旧版画像</b><span>按当前画像重新评分会同步更新分数、匹配标签、匹配理由与不匹配项；人工复核结论与阶段保持不变。</span></div><button type="button" class="btn btn-amber btn-sm" data-action="rescore">重新评分</button></div>' : '') +
      '</section>';

    viewEl.innerHTML = pageHead('07 / 人才库', '人才库', 'AI 筛选完成后自动沉淀，按「精准 / 高度 / 部分 / 低匹配 / 不匹配 / 待人工复筛」标注归档，供后续岗位复用与检索。',
      '<button type="button" class="btn btn-ghost" data-action="export-talent-csv">导出人才库 CSV</button>') +
      statHtml + toolbar + '<div id="talent-list"></div>';
    renderTalentList();
  }
  function renderTalentList() {
    var box = qs('#talent-list'); if (!box) return;
    var all = state.talents;
    var list = filteredTalents();
    var listHtml;
    if (!all.length) {
      listHtml = '<section class="card"><div class="big-empty"><div class="big-empty-ico">' + ICONS.talent + '</div><b>人才库还没有沉淀</b><span>在 AI 筛选中心对候选人完成逐条盘点后，系统会按匹配标签自动沉淀到这里，方便后续岗位复用。</span><div class="big-empty-actions"><button type="button" class="btn btn-primary" data-goto="ai">去 AI 筛选中心</button></div></div></section>';
    } else if (!list.length) {
      listHtml = '<section class="card">' + emptyNote('没有符合条件的人才', '换一个匹配标签，或清空搜索关键词。') + '</section>';
    } else {
      listHtml = '<div class="talent-grid">' + list.map(function (t) {
        var cand = candidateById(t.candidateId);
        return '<article class="card talent-card">' +
          '<div class="talent-top"><span class="avatar">' + esc((t.name || '？').charAt(0)) + '</span><div class="talent-main"><b>' + esc(t.name) + '</b><small>' + esc([t.education || '学历未提及', t.years == null ? '年限未写明' : t.years + ' 年经验', '来源：' + t.jobName].join(' · ')) + '</small></div>' + matchTagPill(t.tag) + '</div>' +
          '<div class="talent-score-row"><b class="talent-score">' + fmtNum(t.score) + '</b><span>匹配分</span><span class="talent-date">沉淀于 ' + fmtDate(t.depositedAt) + '</span></div>' +
          '<div class="talent-skills">' + skillChips(t.skills, 6) + '</div>' +
          '<div class="talent-why">' +
          '<div class="tw-row tw-why"><span class="tw-tag ok">匹配理由</span><span>' + esc((t.matchReasons || []).slice(0, 2).join('；') || '暂无（可重新评分生成）') + '</span></div>' +
          '<div class="tw-row tw-gap"><span class="tw-tag warn">不匹配项</span><span>' + esc((t.mismatches && t.mismatches.length ? t.mismatches.slice(0, 2).join('；') : '未发现明显不匹配项')) + '</span></div>' +
          '</div>' +
          '<div class="talent-acts">' +
          (cand ? '<button type="button" class="btn btn-soft btn-sm" data-view-candidate="' + esc(t.candidateId) + '">查看档案</button>' : '<span class="muted">原始简历已删除</span>') +
          '<button type="button" class="btn btn-ghost btn-sm danger-text" data-action="remove-talent" data-id="' + esc(t.id) + '">移除沉淀</button>' +
          '</div></article>';
      }).join('') + '</div>' +
        '<p class="field-hint list-foot">人才库自动按「匹配分从高到低」排序（可切换），并保留筛选时的画像快照、匹配理由与不匹配项；画像更新后点上方「重新评分」或到 AI 筛选中心重新盘点，标注会同步更新。</p>';
    }
    box.innerHTML = listHtml;
  }
  function fmtDate(iso) {
    var d = new Date(iso); if (isNaN(d.getTime())) return '—';
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function exportTalentCSV() {
    var list = filteredTalents();
    if (!list.length) { toast('当前没有可导出的人才记录', 'info'); return; }
    var headers = ['姓名', '匹配标签', '匹配分', 'AI结论', '技能标签', '最高学历', '工作年限', '来源岗位', '沉淀时间', '最近更新'];
    var q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    var lines = [headers.map(q).join(',')];
    list.forEach(function (t) {
      lines.push([t.name, E.MATCH_TAG_LABELS[t.tag], fmtNum(t.score), E.CONCLUSION_LABELS[t.conclusion] || '', (t.skills || []).join('/'), t.education || '未提及', t.years == null ? '未写明' : t.years + ' 年', t.jobName, fmtDateTime(t.depositedAt), fmtDateTime(t.updatedAt || t.depositedAt)].map(q).join(','));
    });
    downloadText('\uFEFF' + lines.join('\r\n'), '人才库_' + stamp() + '.csv', 'text/csv');
    addLog('导出人才库 CSV', '人才库', '导出 ' + list.length + ' 条（不含联系方式与简历原文）');
    persist();
    toast('已导出 ' + list.length + ' 条人才记录（不含联系方式与简历原文）', 'success');
  }
  function removeTalent(id) {
    var t = state.talents.filter(function (x) { return x.id === id; })[0]; if (!t) return;
    confirmDialog({
      title: '移除人才沉淀', confirmLabel: '移除沉淀', danger: false,
      html: '<p>将把「<b>' + esc(t.name) + '</b>」从人才库移除，原始简历与筛选记录仍保留在简历资源池。</p>',
      onConfirm: function () {
        state.talents = state.talents.filter(function (x) { return x.id !== id; });
        addLog('移除人才沉淀', t.name, '从人才库移除（来源：' + t.jobName + '）'); persist(); renderSidebar(); renderTalent(); toast('已从人才库移除', 'success');
      }
    });
  }

  /* ---------------- 视图八：人才画像（原岗位画像） ---------------- */



  function renderProfile() {
    var job = activeJob();
    if (!draftJob || draftJob.id !== job.id) draftJob = clone(job);
    if (E.LAYER_IDS.indexOf(ui.profileTab) === -1) ui.profileTab = 'must';
    var eduOpts = [['', '不限'], ['大专', '大专'], ['本科', '本科'], ['硕士', '硕士'], ['博士', '博士']].map(function (o) {
      return '<option value="' + o[0] + '"' + ((draftJob.gates.education || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
    }).join('');
    var th = E.normalizeThresholds(draftJob.thresholds);
    viewEl.innerHTML = pageHead('08 / 人才画像', '人才画像', '人才画像是岗位信息的筛选标准：从「招聘项目 → 岗位信息 → 编辑岗位信息」进入本页；先定硬门槛，再维护五层关键词与权重、排除词与分数线，保存后对之后导入和盘点的简历生效。可用「AI 生成画像建议」从需求 / 岗位职责文本提取门槛与关键词初稿，核对后再保存。', '<button type="button" class="btn btn-primary" data-action="ai-profile">AI 生成画像建议</button>') +
      '<div class="profile-grid">' +
      '<div class="profile-main">' +
      '<section class="card">' +
      '<div class="card-head"><div><h3>基本信息</h3><p>用于岗位归档与导出，不参与评分。</p></div></div>' +
      '<div class="form-grid two">' +
      '<label class="field"><span>岗位名称</span><input class="input" type="text" data-bind="name" value="' + esc(draftJob.name || '') + '" placeholder="如：大客户销售经理" maxlength="40"></label>' +
      '<label class="field"><span>所属部门</span><input class="input" type="text" data-bind="dept" value="' + esc(draftJob.dept || '') + '" placeholder="如：销售部" maxlength="40"></label>' +
      '<label class="field"><span>用人经理</span><input class="input" type="text" data-bind="manager" value="' + esc(draftJob.manager || '') + '" placeholder="选填"></label>' +
      '<label class="field"><span>职级</span><input class="input" type="text" data-bind="level" value="' + esc(draftJob.level || '') + '" placeholder="如：经理 / M2" maxlength="30"></label>' +
      '</div>' +
      '</section>' +
      '<section class="card">' +
      '<div class="card-head"><div><h3>硬门槛</h3><p>任一门槛明确不满足即「不通过」；简历信息不足以判断时标为待核实，结论最高只到「复核」。</p></div><span class="card-tag">一票否决</span></div>' +
      '<div class="form-grid three">' +
      '<label class="field"><span>最低学历</span><select class="select" data-bind="gates.education">' + eduOpts + '</select></label>' +
      '<label class="field"><span>最低工作年限</span><div class="input-affix"><input class="input" type="number" min="0" max="45" step="1" data-bind="gates.minYears" value="' + esc(draftJob.gates.minYears === '' || draftJob.gates.minYears == null ? 0 : draftJob.gates.minYears) + '"><span class="affix">年</span></div></label>' +
      '<label class="field"><span>必备技能最低命中</span><div class="input-affix"><input class="input" type="number" min="0" step="1" data-bind="gates.mustMin" value="' + esc(draftJob.gates.mustMin === '' || draftJob.gates.mustMin == null ? 0 : draftJob.gates.mustMin) + '"><span class="affix">项</span></div></label>' +
      '</div>' +
      '<p class="field-hint" id="must-gate-hint"></p>' +
      '</section>' +
      '<section class="card keywords-card">' +
      '<div class="card-head"><div><h3>关键词库</h3><p>只认带原文证据的命中；同义词用逗号分隔；以 <code>re:</code> 开头按正则匹配（如 <code>re:\\d+%</code> 匹配量化百分比）。权重 1–5 表示该词在本层内的重要程度。</p></div></div>' +
      '<div class="layer-tabs" id="layer-tabs"></div>' +
      '<div class="layer-panel" id="layer-panel"></div>' +
      '</section>' +
      '</div>' +
      '<aside class="profile-side">' +
      '<section class="card side-card">' +
      '<div class="card-head"><h3>画像摘要</h3><span class="saved-tag" id="saved-tag">已保存</span></div>' +
      '<div id="profile-errors" class="form-errors" hidden></div>' +
      '<div class="sum-job"><b id="sum-job-name">' + esc(draftJob.name || '未命名岗位') + '</b><span id="sum-job-meta">' + esc([draftJob.dept, draftJob.level].filter(Boolean).join(' · ') || '未填写部门与职级') + '</span></div>' +
      '<div class="sum-block"><div class="sum-label">准入门槛</div><div class="chip-row" id="sum-gates"></div></div>' +
      '<div class="sum-block"><div class="sum-label">分数线</div>' +
      '<div class="inline-fields">' +
      '<label class="field mini"><span>通过线</span><input class="input" type="number" min="0" max="100" step="1" data-bind="thresholds.pass" value="' + esc(th.pass) + '"></label>' +
      '<label class="field mini"><span>复核线</span><input class="input" type="number" min="0" max="100" step="1" data-bind="thresholds.review" value="' + esc(th.review) + '"></label>' +
      '</div>' +
      '<p class="field-hint" id="th-preview"></p>' +
      '</div>' +
      '<div class="sum-block"><div class="sum-label">关键词分布</div><div class="sum-kw" id="sum-keywords"></div></div>' +
      '<div class="sum-actions">' +
      '<button type="button" class="btn btn-primary block" id="btn-save-side" data-action="save-profile">保存画像</button>' +
      '<button type="button" class="btn btn-ghost block" data-action="reset-profile">还原为已保存版本</button>' +
      '</div>' +
      '</section>' +
      '<section class="card side-card">' +
      '<div class="card-head"><h3>评分权重</h3><span class="card-tag" id="weight-total">合计 100%</span></div>' +
      '<div class="weight-rows">' +
      E.LAYERS.map(function (l) {
        return '<div class="weight-row"><span class="weight-name"><i class="dot layer-' + l.id + '"></i>' + l.name + '</span><div class="input-affix narrow"><input class="input" type="number" min="0" max="100" step="1" data-weight="' + l.id + '" value="' + esc(draftJob.layerWeights[l.id] === '' || draftJob.layerWeights[l.id] == null ? 0 : draftJob.layerWeights[l.id]) + '"><span class="affix">%</span></div></div>';
      }).join('') +
      '</div>' +
      '<p class="field-hint" id="weight-hint">权重只在有定义关键词的层之间按比例分配；合计不足或超过 100% 时自动归一。</p>' +
      '</section>' +
      '<section class="card side-card">' +
      '<div class="card-head"><div><h3>排除词</h3><p>命中每条扣 ' + E.EXCLUDE_PENALTY_PER_HIT + ' 分（最多 ' + E.EXCLUDE_PENALTY_CAP + ' 分），并把结论降级为「复核」，不直接淘汰。</p></div></div>' +
      '<div class="exclude-chips" id="exclude-chips"></div>' +
      '<div class="add-row"><input class="input" type="text" id="exclude-input" placeholder="如：仅限实习，回车添加" maxlength="30"><button type="button" class="btn btn-ghost btn-sm" data-action="add-exclude">添加</button></div>' +
      '</section>' +
      '<div class="profile-actions-row">' +
      '<button type="button" class="btn btn-soft btn-sm" data-action="ai-profile">AI 生成画像建议</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="template-new">从模板新建岗位</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="duplicate-job">复制当前岗位</button>' +
      '<button type="button" class="btn btn-ghost btn-sm danger-text" data-action="delete-job">删除当前岗位</button>' +
      '</div>' +
      '</aside>' +
      '</div>' +
      '<div class="savebar" id="profile-savebar" hidden><span class="savebar-dot"></span><span>画像有未保存的修改</span><button type="button" class="btn btn-sm savebar-ghost" data-action="reset-profile">放弃</button><button type="button" class="btn btn-sm savebar-save" data-action="save-profile">保存画像</button></div>';

    tabsEl = qs('#layer-tabs', viewEl);
    panelEl = qs('#layer-panel', viewEl);
    renderKeywordPanel();
    updateProfileMeta();
    renderSavedTag();
  }
  function renderSavedTag() {
    var tag = qs('#saved-tag'); if (!tag) return;
    var meta = qs('#sum-job-meta');
    if (meta) meta.textContent = [draftJob.dept, draftJob.level, draftJob.manager ? '用人经理 ' + draftJob.manager : ''].filter(Boolean).join(' · ') || '未填写部门与职级';
  }
  function renderKeywordPanel() {
    if (!draftJob || !tabsEl || !panelEl) return;
    var tab = ui.profileTab, layer = E.LAYERS_BY_ID[tab], kws = draftJob.keywords[tab] || [];
    tabsEl.innerHTML = E.LAYERS.map(function (l) {
      var c = (draftJob.keywords[l.id] || []).filter(function (k) { return k && String(k.text || '').trim(); }).length;
      return '<button type="button" class="layer-tab' + (l.id === tab ? ' active' : '') + '" data-layer-tab="' + l.id + '"><i class="dot layer-' + l.id + '"></i>' + l.name + '<em>' + c + '</em></button>';
    }).join('');
    var rows = kws.map(function (k, i) {
      var weightOpts = [1, 2, 3, 4, 5].map(function (w) { return '<option value="' + w + '"' + (Number(k.weight) === w ? ' selected' : '') + '>' + w + '</option>'; }).join('');
      return '<div class="kw-row" data-kw-index="' + i + '">' +
        '<input class="input kw-text" type="text" data-kw-field="text" value="' + esc(k.text || '') + '" placeholder="关键词或 re: 正则" spellcheck="false">' +
        '<input class="input kw-syn" type="text" data-kw-field="synonyms" value="' + esc((k.synonyms || []).join('，')) + '" placeholder="同义词，用逗号分隔" spellcheck="false">' +
        '<select class="select kw-weight" data-kw-field="weight" title="权重 1–5">' + weightOpts + '</select>' +
        '<button type="button" class="icon-btn danger" data-action="delete-keyword" data-kw-index="' + i + '" title="删除关键词">×</button>' +
        '</div>';
    }).join('');
    var w = Math.round(Number(draftJob.layerWeights[tab]) || 0);
    panelEl.innerHTML =
      '<div class="layer-toolbar">' +
      '<div class="layer-info"><b><i class="dot layer-' + tab + '"></i>' + layer.name + '</b><span class="layer-desc">' + layer.desc + '</span></div>' +
      '<div class="layer-tools"><span class="weight-tag">层权重 ' + w + '%</span><button type="button" class="btn btn-soft btn-sm" data-action="add-keyword">+ 添加关键词</button></div>' +
      '</div>' +
      '<div class="kw-head"><span>关键词</span><span>同义词（逗号分隔）</span><span>权重</span><span></span></div>' +
      '<div class="kw-rows">' + (rows || '<div class="mini-empty"><b>这一层还没有关键词</b><span>点击右上角「添加关键词」，填好同义词后再保存画像。</span></div>') + '</div>' +
      '<div class="layer-foot">' + kws.length + ' 个关键词进入本层计分；留空的关键词保存时会被忽略。</div>';
  }
  function updateProfileMeta() {
    if (!draftJob || ui.view !== 'profile') return;
    var g = draftJob.gates || {};
    var chips = [];
    chips.push('<span class="chip">' + (g.education ? '学历 ' + esc(g.education) + ' 及以上' : '学历不限') + '</span>');
    chips.push('<span class="chip">' + (Number(g.minYears) > 0 ? '工作年限 ≥ ' + esc(Number(g.minYears)) + ' 年' : '年限不限') + '</span>');
    var mustList = (draftJob.keywords.must || []).filter(function (k) { return k && String(k.text || '').trim(); });
    var mh = Number(g.mustMin) || 0;
    if (mustList.length) {
      chips.push('<span class="chip' + (mh > 0 && mh < mustList.length ? ' amber' : '') + '">' + (mh > 0 ? '必备技能 ≥ ' + Math.min(mh, mustList.length) + '/' + mustList.length + ' 项' : '必备技能 ' + mustList.length + ' 项全部命中') + '</span>');
    } else {
      chips.push('<span class="chip warn">必备技能未配置</span>');
    }
    var sg = qs('#sum-gates'); if (sg) sg.innerHTML = chips.join('');
    var sk = qs('#sum-keywords');
    if (sk) {
      sk.innerHTML = E.LAYERS.map(function (l) {
        var c = (draftJob.keywords[l.id] || []).filter(function (k) { return k && String(k.text || '').trim(); }).length;
        return '<div class="sum-kw-row"><span class="sum-kw-name"><i class="dot layer-' + l.id + '"></i>' + l.name + '</span><b>' + c + ' 个</b></div>';
      }).join('');
    }
    var total = 0;
    E.LAYER_IDS.forEach(function (id) { var w = Number(draftJob.layerWeights[id]); if (isFinite(w) && w > 0) total += w; });
    var wt = qs('#weight-total');
    if (wt) { wt.textContent = '合计 ' + fmtNum(total) + '%'; wt.classList.toggle('warn', Math.abs(total - 100) > 0.001); }
    var tag = qs('.weight-tag'); if (tag) tag.textContent = '层权重 ' + fmtNum(Number(draftJob.layerWeights[ui.profileTab]) || 0) + '%';
    if (tabsEl) {
      qsa('.layer-tab', tabsEl).forEach(function (btn) {
        var id = btn.dataset.layerTab, em = qs('em', btn);
        if (em) em.textContent = (draftJob.keywords[id] || []).filter(function (k) { return k && String(k.text || '').trim(); }).length;
      });
    }
    var hint = qs('#must-gate-hint');
    if (hint) hint.textContent = mustList.length
      ? '当前必备技能 ' + mustList.length + ' 项：至少命中 ' + (mh > 0 ? Math.min(mh, mustList.length) : mustList.length) + ' 项（最低命中填 0 表示需全部命中）。'
      : '尚未配置必备技能关键词，此项门槛暂不生效。';
    var th = E.normalizeThresholds(draftJob.thresholds);
    var tp = qs('#th-preview'); if (tp) tp.textContent = '≥ ' + th.pass + ' 分通过 · ' + th.review + '–' + th.pass + ' 分复核 · < ' + th.review + ' 分不通过';
    renderExcludeChips();
    var dirty = isProfileDirty();
    var sb = qs('#profile-savebar'); if (sb) sb.hidden = !dirty;
    var st = qs('#saved-tag'); if (st) { st.textContent = dirty ? '有未保存修改' : '已保存'; st.classList.toggle('dirty', dirty); }
    var jobName = qs('#sum-job-name'); if (jobName) jobName.textContent = String(draftJob.name || '').trim() || '未命名岗位';
    var meta = qs('#sum-job-meta'); if (meta) meta.textContent = [String(draftJob.dept || '').trim(), String(draftJob.level || '').trim(), draftJob.manager ? '用人经理 ' + String(draftJob.manager).trim() : ''].filter(Boolean).join(' · ') || '未填写部门与职级';
    if (!dirty) { var pe = qs('#profile-errors'); if (pe) { pe.hidden = true; pe.innerHTML = ''; } }
  }
  function renderExcludeChips() {
    var box = qs('#exclude-chips'); if (!box || !draftJob) return;
    var list = draftJob.exclude || [];
    if (!list.length) { box.innerHTML = '<span class="mini-empty-inline">未设置排除词</span>'; return; }
    box.innerHTML = list.map(function (x, i) {
      return '<span class="ex-chip">' + esc(String(x).replace(/^re:/i, '正则 ')) + '<button type="button" data-action="remove-exclude" data-index="' + i + '" aria-label="删除排除词">×</button></span>';
    }).join('');
  }
  function addExcludeFromInput() {
    var input = qs('#exclude-input'); if (!input || !draftJob) return;
    var v = String(input.value || '').trim();
    if (!v) { input.focus(); return; }
    if ((draftJob.exclude || []).some(function (x) { return String(x).toLowerCase() === v.toLowerCase(); })) { toast('该排除词已存在', 'info'); input.value = ''; return; }
    draftJob.exclude = draftJob.exclude || []; draftJob.exclude.push(v);
    input.value = '';
    renderExcludeChips(); updateProfileMeta();
  }
  function openTemplateModal() {
    var html = '<p class="modal-lead">选择一个岗位模板作为起点。模板会生成一份新的岗位画像（不会修改当前岗位），创建后可继续调整关键词与门槛。</p><div class="tpl-list">' +
      D.TEMPLATES.map(function (t) {
        var kw = E.LAYER_IDS.reduce(function (s, id) { return s + (t.job.keywords[id] || []).length; }, 0);
        return '<div class="tpl-item"><div class="tpl-main"><div class="tpl-top"><b>' + esc(t.name) + '</b><span class="pill pill-neutral">' + esc(t.tag) + '</span><span class="tpl-tagline">' + esc(t.tagline) + '</span></div><p>' + esc(t.desc) + '</p><small>' + kw + ' 个关键词 · 学历 ' + (t.job.gates.education || '不限') + ' · 年限 ≥ ' + t.job.gates.minYears + ' 年 · 必备命中 ' + (t.job.gates.mustMin || (t.job.keywords.must || []).length) + '/' + (t.job.keywords.must || []).length + '</small></div><button type="button" class="btn btn-soft btn-sm" data-tpl="' + t.id + '">使用此模板</button></div>';
      }).join('') + '</div>';
    openModal({ title: '从模板新建岗位', size: 'lg', body: html, actions: [{ label: '取消', kind: 'ghost' }] });
  }
  function createJobFromTemplate(tplId) {
    var tpl = D.TEMPLATES.filter(function (t) { return t.id === tplId; })[0]; if (!tpl) return;
    var job = jobFromTemplate(tpl, state.jobs.map(function (j) { return j.name; }));
    state.jobs.push(job); state.activeJobId = job.id; draftJob = null;
    ui.profileTab = 'must'; ui.poolFilter = 'all'; ui.poolSearch = ''; ui.poolSort = 'score_desc'; ui.importState.lastResult = null;
    ui.projectsTab = 'positions'; ui.projFilter = 'all';
    addLog('新建岗位', job.name, '模板：' + tpl.name);
    persist(); closeDrawer(); renderSidebar();
    switchViewDirect('projects');
    toast('已新建岗位画像「' + job.name + '」，可在岗位信息中查看或编辑', 'success');
  }
  function duplicateActiveJob() {
    if (isProfileDirty()) { toast('请先保存当前画像，再复制岗位', 'info'); return; }
    var src = activeJob(), now = new Date().toISOString();
    var job = clone(src);
    job.id = uid('job'); job.name = uniqueJobName(src.name + ' 副本', state.jobs.map(function (j) { return j.name; }));
    job.createdAt = now; job.updatedAt = now;
    state.jobs.push(job); state.activeJobId = job.id; draftJob = clone(job);
    ui.profileTab = 'must';
    addLog('复制岗位', job.name, '来源：' + src.name);
    persist(); renderSidebar(); renderProfile();
    toast('已复制为「' + job.name + '」', 'success');
  }
  function deleteActiveJob() {
    var job = activeJob();
    if (state.jobs.length <= 1) { toast('至少保留一个岗位画像', 'info'); return; }
    var n = activeCandidates().length;
    confirmDialog({
      title: '删除岗位画像', danger: true, confirmLabel: '删除岗位',
      html: '<p>将删除岗位「<b>' + esc(job.name) + '</b>」、其下 <b>' + n + ' 份</b>候选人记录（含保存的简历原文与复核记录），<b>且不可恢复</b>。</p><p class="confirm-sub">如果只是暂时不用，可以保留岗位不导入新简历。</p>',
      onConfirm: function () {
        state.jobs = state.jobs.filter(function (j) { return j.id !== job.id; });
        state.candidates = state.candidates.filter(function (c) { return c.jobId !== job.id; });
        state.activeJobId = state.jobs[0].id;
        draftJob = null; ui.poolFilter = 'all'; ui.poolSearch = ''; ui.poolSort = 'score_desc'; ui.importState.lastResult = null; ui.auditReport = null;
        addLog('删除岗位', job.name, '连同 ' + n + ' 份候选人记录');
        persist(); closeDrawer(); renderSidebar(); renderSidebar(); renderCurrent();
        toast('已删除岗位「' + job.name + '」', 'success');
      }
    });
  }

  /* ---------------- 视图三：简历导入 ---------------- */

  var scriptPromises = {};
  function loadScriptOnce(src) {
    if (scriptPromises[src]) return scriptPromises[src];
    scriptPromises[src] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { delete scriptPromises[src]; reject(new Error('解析库加载失败，请检查网络后重试，或直接粘贴简历文本')); };
      document.head.appendChild(s);
    });
    return scriptPromises[src];
  }
  function extOf(name) { var m = /\.([A-Za-z0-9]+)$/.exec(String(name || '')); return m ? m[1].toLowerCase() : ''; }
  async function readFileText(file) {
    var buf = await file.arrayBuffer();
    var utf8 = new TextDecoder('utf-8').decode(buf);
    if (utf8.indexOf('\uFFFD') !== -1) {
      try { return new TextDecoder('gbk').decode(buf); } catch (e) { /* ignore */ }
    }
    return utf8;
  }
  async function extractPdfText(file) {
    await loadScriptOnce('https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js');
    var lib = window.pdfjsLib;
    if (!lib) throw new Error('PDF 解析库未就绪，请直接粘贴简历文本');
    try { lib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js'; } catch (e) { /* ignore */ }
    var data = await file.arrayBuffer(), pdf;
    try { pdf = await lib.getDocument({ data: data }).promise; }
    catch (e) { throw new Error('PDF 读取失败：文件可能已加密或损坏，请粘贴文本'); }
    var parts = [];
    for (var i = 1; i <= pdf.numPages; i++) {
      var page = await pdf.getPage(i);
      var tc = await page.getTextContent();
      var line = [];
      (tc.items || []).forEach(function (it) { line.push(it.str); if (it.hasEOL) line.push('\n'); });
      parts.push(line.join(' '));
    }
    return parts.join('\n').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n');
  }
  async function extractDocxText(file) {
    await loadScriptOnce('https://cdn.jsdelivr.net/npm/mammoth@1/mammoth.browser.min.js');
    if (!window.mammoth) throw new Error('DOCX 解析库未就绪，请直接粘贴简历文本');
    var res = await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return res && res.value ? res.value : '';
  }
  async function extractImageText(file) {
    await loadScriptOnce('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
    var T = window.Tesseract;
    if (!T || typeof T.recognize !== 'function') throw new Error('图片 OCR 识别库未就绪，请检查网络后重试，或粘贴文字版');
    var url = URL.createObjectURL(file);
    try {
      var res = await T.recognize(url, 'chi_sim+eng');
      return (res && res.data && res.data.text) || '';
    } catch (e) {
      throw new Error('图片 OCR 识别失败（首次需联网加载中文语言包，扫描件过大或模糊时也可能失败）：请重试、上传清晰图片，或粘贴文字版');
    } finally {
      try { URL.revokeObjectURL(url); } catch (e2) { /* ignore */ }
    }
  }
  async function parseUploadedFile(file) {
    if (file.size > 5 * 1024 * 1024) throw new Error('文件超过 5MB，请精简后重试或直接粘贴文本');
    var ext = extOf(file.name), text = '';
    if (['txt', 'md', 'text', 'csv'].indexOf(ext) >= 0) text = await readFileText(file);
    else if (ext === 'pdf') text = await extractPdfText(file);
    else if (ext === 'docx') text = await extractDocxText(file);
    else if (['doc', 'wps'].indexOf(ext) >= 0) throw new Error('暂不支持旧版 .' + ext + '，请另存为 DOCX / PDF 或粘贴文本');
    else if (['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'].indexOf(ext) >= 0) text = await extractImageText(file);
    else throw new Error('不支持的文件类型 .' + (ext || '未知') + '，请上传 TXT / MD / PDF / DOCX / 图片或粘贴文本');
    var norm = E.normalizeText(text);
    if (!norm) throw new Error('未能从文件中提取到文字' + (ext === 'pdf' ? '（可能是扫描件或图片型 PDF，可截图或上传图片走 OCR，或粘贴文本）' : '（图片可能模糊或语言不支持），请换清晰图片或粘贴文本'));
    return norm;
  }
  function importResume(rawText, opts) {
    opts = opts || {};
    var job = activeJob();
    var text = E.normalizeText(rawText || '');
    if (!text || text.length < E.MIN_RESUME_LENGTH) {
      return { ok: false, message: '简历文本过短（' + text.length + ' 字，至少需要 ' + E.MIN_RESUME_LENGTH + ' 字），可能不是完整简历' };
    }
    var hash = E.hashText(text);
    var dup = state.candidates.some(function (c) { return c.jobId === job.id && c.hash === hash; });
    if (dup) return { ok: false, duplicate: true, message: '与该岗位已有简历内容重复，已跳过' };
    var analysis = E.analyzeResume(text, job, { fileName: opts.fileName || '' });
    var now = new Date().toISOString();
    var provided = String(opts.providedName || '').trim();
    var cand = {
      id: uid('cand'), jobId: job.id, jobName: job.name,
      name: (provided || analysis.extracted.name).slice(0, 30),
      fileName: opts.fileName || '粘贴文本', source: opts.source || 'paste', channel: opts.channel || '未标记',
      rawText: text, hash: hash, importedAt: now, jobUpdatedAt: job.updatedAt, corrections: {},
      decision: 'pending', decisionNote: '', decisionAt: '', analysis: analysis,
      stage: 'imported', aiScreen: null,
      stageHistory: [{ stage: 'imported', at: now, note: '简历入库，完成解析、字段识别与技能标签' }]
    };
    state.candidates.push(cand);
    var skillN = (analysis.extracted.skills || []).length;
    addLog('导入简历', cand.name, '来源：' + (SOURCE_LABELS[cand.source] || cand.source) + ' · 渠道：' + cand.channel + '；阶段：已导入；技能标签 ' + skillN + ' 个；初筛结论：' + E.CONCLUSION_LABELS[analysis.conclusion] + ' ' + fmtNum(analysis.score));
    persist();
    return { ok: true, candidate: cand };
  }
  function summarizeImport(items) {
    var counts = { total: items.length, pass: 0, review: 0, reject: 0, error: 0 };
    items.forEach(function (it) { if (it.ok) counts[it.candidate.analysis.conclusion]++; else counts.error++; });
    return { items: items, counts: counts };
  }
  function renderImport() {
    var job = activeJob();
    viewEl.innerHTML = pageHead('09 / 简历导入', '简历导入', '上传 PDF / DOCX / TXT / MD / 图片简历或粘贴文本：引擎立即完成解析（姓名、年龄、学历、电话、邮箱、来源渠道）、技能标签、关键词匹配与评分，并可按分数排序；同岗位重复简历自动跳过。解析结果支持人工校正。导入后处于「已导入」阶段。', '') +
      '<div class="import-grid">' +
      '<div class="import-main">' +
      '<section class="card">' +
      '<div class="seg-tabs" id="import-tabs">' +
      '<button type="button" class="seg-tab' + (ui.importTab === 'file' ? ' active' : '') + '" data-import-tab="file">上传文件</button>' +
      '<button type="button" class="seg-tab' + (ui.importTab === 'paste' ? ' active' : '') + '" data-import-tab="paste">粘贴文本</button>' +
      '<span class="seg-hint">当前岗位：' + esc(job.name) + ' · 导入即按此画像评分</span>' +
      '</div>' +
      '<div id="import-panel"></div>' +
      '</section>' +
      '<div id="import-result"></div>' +
      '</div>' +
      '<aside class="import-side">' +
      '<section class="card"><div class="card-head"><div><h3>示例简历</h3><p>4 份虚构样本，用于验证筛选链路是否按预期工作。</p></div></div><div id="sample-card-body"></div></section>' +
      '<section class="card import-rules"><div class="card-head"><h3>导入规则与边界</h3></div><ul class="rule-list">' +
      '<li><b>支持格式</b>TXT / MD / PDF / DOCX / 图片（PNG / JPG / WEBP 等，≤ 5MB）。PDF / DOCX 需要联网加载解析库；图片走 Tesseract 中文 OCR（首次需联网加载语言包）；失败时可粘贴文本或上传后人工校正。</li>' +
      '<li><b>云端保存</b>简历原文、评分与复核记录保存在本页关联的云端数据表，团队成员打开同一链接看到同一份数据；未提交的粘贴文本仅作为本机草稿保留。</li>' +
      '<li><b>自动去重</b>同一画像下，正文完全相同的简历会被跳过，避免重复计入。</li>' +
      '<li><b>字段与技能标签</b>自动识别姓名、年龄、最高学历、电话、邮箱，并按技能词典打上技能标签；年龄只作基础信息展示，不参与评分。</li>' +
      '<li><b>入校验</b>少于 ' + E.MIN_RESUME_LENGTH + ' 字或提取不到文字的文件不入库，会在结果区标明原因。</li>' +
      '<li><b>阶段流转</b>入库后为「已导入」；到 AI 筛选中心加入待筛选并完成逐条盘点后，依次进入「人工复核」与「推荐中」。</li>' +
      '<li><b>人工校正</b>解析结果可在候选人档案 →「校正信息」中修改姓名、渠道、年龄、学历、年限、电话、邮箱与技能标签，保存后按校正字段重新评分与判定门槛。</li>' +
      '<li><b>不做的事</b>不会自动发送任何邮件或拒信；OCR 与解析库依赖网络，离线时请粘贴文本。</li>' +
      '</ul></section>' +
      '</aside>' +
      '</div>';
    renderImportPanel();
    renderImportResult();
  }
  function renderImportPanel() {
    var panel = qs('#import-panel'); if (!panel) return;
    qsa('#import-tabs .seg-tab').forEach(function (b) { b.classList.toggle('active', b.dataset.importTab === ui.importTab); });
    if (ui.importTab === 'file') {
      panel.innerHTML =
        '<div class="dropzone" id="dropzone">' +
        '<input type="file" id="file-input" multiple accept=".txt,.md,.pdf,.docx,.png,.jpg,.jpeg,.webp,.bmp,.gif,text/plain,application/pdf,image/*" hidden>' +
        '<div class="drop-icon"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V5"/><path d="M7.5 9.5L12 5l4.5 4.5"/><path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15"/></svg></div>' +
        '<div class="drop-title">拖拽简历文件到此处，或 <span class="link-btn">选择文件</span></div>' +
        '<div class="drop-sub">支持 TXT / MD / PDF / DOCX / PNG / JPG / WEBP，单个不超过 5MB；可一次选择多份</div>' +
        '</div>' +
        '<label class="field import-channel-field"><span>本批简历来源渠道（记入渠道效果分析）</span><select class="select" id="import-channel">' + channelOptionsHtml(ui.importChannel) + '</select></label>' +
        '<div id="pending-list"></div>' +
        '<div class="panel-actions"><button type="button" class="btn btn-primary" id="btn-process-files" disabled>开始解析并评分</button><button type="button" class="btn btn-ghost btn-sm" id="btn-clear-files" data-action="clear-files" hidden>清空列表</button></div>';
      renderPendingList();
    } else {
      var pasteDraft = readPasteDraft();
      panel.innerHTML =
        '<div class="paste-form">' +
        '<label class="field"><span>候选人姓名（选填，留空则从简历自动识别）</span><input class="input" type="text" id="paste-name" placeholder="如：张明远" maxlength="30" autocomplete="off" value="' + esc(pasteDraft.name || '') + '"></label>' +
        '<label class="field"><span>来源渠道（记入渠道效果分析）</span><select class="select" id="paste-channel">' + channelOptionsHtml(pasteDraft.channel || ui.importChannel) + '</select></label>' +
        '<label class="field"><span>简历正文</span><textarea class="textarea" id="paste-text" rows="12" placeholder="把简历全文粘贴到这里，建议包含姓名、教育经历、工作经历与业绩描述。&#10;&#10;系统只依据正文中出现的原文证据做判断，不会猜测简历没写的内容。">' + esc(pasteDraft.text || '') + '</textarea></label>' +
        '<div class="panel-actions"><span class="field-hint inline">至少 ' + E.MIN_RESUME_LENGTH + ' 个字符；内容保存到云端数据表，未提交前仅作为本机草稿保留。</span><button type="button" class="btn btn-primary" id="btn-process-paste">解析并评分</button></div>' +
        '</div>';
    }
    updateImportButtons();
  }
  function fileExtTag(name) {
    var ext = extOf(name).toUpperCase();
    return '<span class="ext-tag">' + esc(ext || 'FILE') + '</span>';
  }
  function renderPendingList() {
    var box = qs('#pending-list'); if (!box) return;
    var st = ui.importState;
    if (!st.pending.length) { box.innerHTML = ''; updateImportButtons(); return; }
    box.innerHTML = '<div class="file-list">' + st.pending.map(function (f) {
      var statusText = f.status === 'pending' ? '待解析' : f.status === 'parsing' ? (f.message || '解析中…') : f.status === 'done' ? (f.message || '已完成') : (f.message || '解析失败');
      var cls = f.status === 'done' ? 'pill-pass' : f.status === 'error' ? 'pill-reject' : f.status === 'parsing' ? 'pill-review' : 'pill-neutral';
      return '<div class="file-row"><span class="file-ico">' + fileExtTag(f.name) + '</span>' +
        '<div class="file-info"><b title="' + esc(f.name) + '">' + esc(f.name) + '</b><small>' + fmtSize(f.size) + '</small></div>' +
        '<span class="pill ' + cls + ' file-status" title="' + esc(statusText) + '">' + esc(statusText) + '</span>' +
        (st.processing ? '' : '<button type="button" class="icon-btn" data-action="remove-file" data-id="' + esc(f.id) + '" title="移除">×</button>') +
        '</div>';
    }).join('') + '</div>';
    updateImportButtons();
  }
  function updateImportButtons() {
    var st = ui.importState;
    var btn = qs('#btn-process-files');
    if (btn) {
      var pending = st.pending.filter(function (f) { return f.status === 'pending'; });
      btn.disabled = st.processing || !pending.length;
      btn.textContent = st.processing ? '正在解析…' : '开始解析并评分' + (pending.length ? '（' + pending.length + '）' : '');
    }
    var clear = qs('#btn-clear-files'); if (clear) clear.hidden = st.processing || !st.pending.length;
    var pasteBtn = qs('#btn-process-paste'); if (pasteBtn) pasteBtn.disabled = st.processing;
    var browse = qs('#dropzone'); if (browse) browse.classList.toggle('busy', st.processing);
  }
  function addFiles(fileList) {
    if (ui.importState.processing) { toast('正在解析中，请稍候', 'info'); return; }
    var added = 0;
    Array.prototype.slice.call(fileList || []).forEach(function (file) {
      var dup = ui.importState.pending.some(function (p) { return p.name === file.name && p.size === file.size; });
      if (dup) return;
      ui.importState.pending.push({ id: uid('f'), file: file, name: file.name, size: file.size, status: 'pending', message: '' });
      added++;
    });
    if (ui.importState.pending.length > 30) {
      ui.importState.pending = ui.importState.pending.slice(0, 30);
      toast('单次最多处理 30 份，多出的文件已忽略', 'info');
    }
    renderPendingList();
    if (!added && fileList && fileList.length) toast('文件已在列表中', 'info');
  }
  async function processPendingFiles() {
    var st = ui.importState;
    if (st.processing) return;
    var pending = st.pending.filter(function (f) { return f.status === 'pending'; });
    if (!pending.length) { toast('没有待解析的文件', 'info'); return; }
    st.processing = true; updateImportButtons(); renderPendingList();
    var items = [];
    for (var i = 0; i < pending.length; i++) {
      var p = pending[i];
      p.status = 'parsing'; p.message = '正在读取…';
      renderPendingList();
      try {
        var text = await parseUploadedFile(p.file);
        var r = importResume(text, { fileName: p.name, source: 'file', providedName: '', channel: ui.importChannel });
        if (r.ok) {
          p.status = 'done'; p.message = '已入库 · 已导入 · 标签 ' + (r.candidate.analysis.extracted.skills || []).length + ' 个';
          items.push({ ok: true, candidate: r.candidate, fileName: p.name });
        } else {
          p.status = 'error'; p.message = r.message;
          items.push({ ok: false, fileName: p.name, message: r.message });
        }
      } catch (err) {
        p.status = 'error'; p.message = err && err.message ? err.message : '解析失败';
        items.push({ ok: false, fileName: p.name, message: p.message });
      }
      renderPendingList();
    }
    st.processing = false;
    st.lastResult = summarizeImport(items);
    renderPendingList();
    renderImportResult();
    updateImportButtons();
    renderSidebar();
    var c = st.lastResult.counts;
    if (c.pass + c.review + c.reject > 0) toast('已入库 ' + (c.pass + c.review + c.reject) + ' 份：通过 ' + c.pass + ' · 复核 ' + c.review + ' · 不通过 ' + c.reject + (c.error ? '；' + c.error + ' 份未入库' : ''), 'success');
    else if (c.error) toast('没有简历入库，请查看下方原因', 'error');
  }
  function processPaste() {
    var ta = qs('#paste-text'); if (!ta) return;
    var nameInput = qs('#paste-name');
    var text = ta.value;
    var name = nameInput ? nameInput.value.trim() : '';
    var r = importResume(text, { fileName: '粘贴文本', source: 'paste', providedName: name, channel: ui.importChannel });
    if (r.ok) {
      var cand = r.candidate;
      ui.importState.lastResult = summarizeImport([{ ok: true, candidate: cand, fileName: '粘贴文本' }]);
      ta.value = ''; if (nameInput) nameInput.value = '';
      clearPasteDraft();
      renderImportResult(); renderSidebar();
      toast('已入库：' + cand.name + ' · ' + E.CONCLUSION_LABELS[cand.analysis.conclusion] + ' ' + fmtNum(cand.analysis.score), 'success');
      var res = qs('#import-result'); if (res) { try { res.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { /* ignore */ } }
    } else {
      ui.importState.lastResult = summarizeImport([{ ok: false, fileName: '粘贴文本', message: r.message }]);
      renderImportResult();
      toast(r.message, 'error');
    }
  }
  function loadSamples() {
    var items = [];
    D.SAMPLE_RESUMES.forEach(function (s) {
      var r = importResume(s.text, { fileName: s.fileName, source: 'sample', providedName: s.name, channel: s.channel || '未标记' });
      if (r.ok) items.push({ ok: true, candidate: r.candidate, fileName: s.fileName });
      else items.push({ ok: false, fileName: s.fileName, message: r.message });
    });
    var res = summarizeImport(items);
    ui.importState.lastResult = res;
    renderSidebar();
    if (ui.view === 'import') {
      renderImportResult(); renderSampleCardBody(); renderSidebar();
      var okN = res.counts.pass + res.counts.review + res.counts.reject;
      if (okN) toast('已载入 ' + okN + ' 份示例简历' + (res.counts.error ? '，' + res.counts.error + ' 份已存在或跳过' : ''), 'success');
      else toast('示例简历已存在，未重复导入', 'info');
      var box = qs('#import-result'); if (box) { try { box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { /* ignore */ } }
    } else {
      renderCurrent();
      var c = res.counts, ok = c.pass + c.review + c.reject;
      if (ok) toast('已载入 ' + ok + ' 份示例简历：通过 ' + c.pass + ' · 复核 ' + c.review + ' · 不通过 ' + c.reject, 'success');
      else toast('示例简历已存在，未重复导入', 'info');
    }
  }
  function removeSamples() {
    var samples = state.candidates.filter(function (c) { return c.source === 'sample'; });
    if (!samples.length) { toast('当前没有示例简历', 'info'); return; }
    state.candidates = state.candidates.filter(function (c) { return c.source !== 'sample'; });
    if (ui.drawerId && samples.some(function (c) { return c.id === ui.drawerId; })) closeDrawer();
    addLog('移除示例简历', '示例数据', '移除 ' + samples.length + ' 份');
    persist(); renderSidebar(); renderCurrent();
    toast('已移除 ' + samples.length + ' 份示例简历', 'success');
  }
  function renderSampleCardBody() {
    var box = qs('#sample-card-body'); if (!box) return;
    var existing = activeCandidates().filter(function (c) { return c.source === 'sample'; }).length;
    box.innerHTML = '<div class="sample-list">' + D.SAMPLE_RESUMES.map(function (s) {
      return '<div class="sample-row"><div class="sample-main"><b>' + esc(s.name) + '<span class="sample-exp exp-' + s.expected + '">验证：' + E.CONCLUSION_LABELS[s.expected] + '</span></b><small>' + esc(s.tagline) + '</small></div></div>';
    }).join('') + '</div>' +
      '<p class="field-hint">验证结论按默认「大客户销售经理」画像标注，仅用于检查系统是否按预期工作；切换到其他岗位画像后结果会不同。</p>' +
      '<div class="sample-actions"><button type="button" class="btn btn-primary block" data-action="load-samples">' + (existing ? '再次载入示例（自动跳过已有）' : '一键载入 4 份示例简历') + '</button>' +
      (existing || state.candidates.some(function (c) { return c.source === 'sample'; }) ? '<button type="button" class="btn btn-ghost btn-sm block" data-action="remove-samples">移除全部示例简历</button>' : '') +
      '</div>';
  }
  function renderImportResult() {
    renderSampleCardBody();
    var box = qs('#import-result'); if (!box) return;
    var res = ui.importState.lastResult; if (!res) { box.innerHTML = ''; return; }
    var c = res.counts;
    var summary = '本次共处理 ' + c.total + ' 份：通过 ' + c.pass + ' · 复核 ' + c.review + ' · 不通过 ' + c.reject + (c.error ? ' · 未入库 ' + c.error : '');
    var rows = res.items.map(function (it) {
      if (it.ok) {
        var an = it.candidate.analysis;
        return '<div class="result-row">' +
          '<span class="avatar">' + esc((it.candidate.name || '？').charAt(0)) + '</span>' +
          '<div class="result-main"><b>' + esc(it.candidate.name) + '<small>' + esc(it.fileName) + '</small></b><p>' + esc(an.reason) + '</p></div>' +
          '<div class="result-side">' + conclusionPill(an.conclusion) + '<span class="result-score">' + fmtNum(an.score) + '</span><button type="button" class="btn btn-ghost btn-sm" data-view-candidate="' + esc(it.candidate.id) + '">查看证据</button></div>' +
          '</div>';
      }
      return '<div class="result-row error">' +
        '<span class="avatar warn">!</span>' +
        '<div class="result-main"><b>' + esc(it.fileName || '未命名文件') + '<small>未入库</small></b><p>' + esc(it.message) + '</p></div>' +
        '</div>';
    }).join('');
    box.innerHTML = '<section class="card result-card">' +
      '<div class="card-head"><div><h3>本次解析结果</h3><p>' + esc(summary) + '</p></div><button type="button" class="btn btn-ghost btn-sm" data-goto="pool">前往简历资源池 →</button></div>' +
      '<div class="result-list">' + rows + '</div>' +
      '</section>';
  }

  /* ---------------- 候选人抽屉 ---------------- */

  function currentDrawerCandidate() {
    return state.candidates.filter(function (c) { return c.id === ui.drawerId; })[0] || null;
  }
  function ringSvg(score, conclusion) {
    var c = 188.5;
    var off = c * (1 - Math.max(0, Math.min(100, Number(score) || 0)) / 100);
    return '<svg class="ring" viewBox="0 0 76 76" width="78" height="78" aria-hidden="true">' +
      '<circle cx="38" cy="38" r="30" class="ring-track"/>' +
      '<circle cx="38" cy="38" r="30" class="ring-fill ring-' + conclusion + '" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 38 38)"/>' +
      '</svg>';
  }
  function buildCandidatePrompt(c, job) {
    var a = c.analysis;
    var kwLine = function (id) {
      return (job.keywords[id] || []).map(function (k) { return k.text; }).join('、') || '未配置';
    };
    var misses = [];
    a.layers.forEach(function (l) { l.missed.forEach(function (m) { misses.push(E.kwLabel(m.text)); }); });
    var hits = [];
    a.layers.forEach(function (l) { l.hits.forEach(function (h) { hits.push(E.kwLabel(h.text)); }); });
    return [
      '你是招聘初筛复核助手。请基于下方岗位画像与候选人简历，独立给出复核意见，不要被“系统初筛结果”影响判断。',
      '',
      '【岗位画像】',
      '岗位：' + job.name + (job.dept ? '（' + job.dept + '）' : ''),
      '硬门槛：学历 ' + (job.gates.education || '不限') + '；工作年限 ≥ ' + (job.gates.minYears || 0) + ' 年；必备技能「' + kwLine('must') + '」至少命中 ' + (job.gates.mustMin > 0 ? job.gates.mustMin : (job.keywords.must || []).length) + ' 项',
      '关键词库：',
      '· 必备技能：' + kwLine('must'),
      '· 核心职责：' + kwLine('core'),
      '· 行业背景：' + kwLine('industry'),
      '· 成果量化：' + kwLine('achievement'),
      '· 加分项：' + kwLine('plus'),
      '排除词：' + ((job.exclude || []).join('、') || '无'),
      '分数线：匹配分 ≥ ' + a.thresholds.pass + ' 为通过，' + a.thresholds.review + '–' + a.thresholds.pass + ' 为复核，< ' + a.thresholds.review + ' 为不通过。',
      '',
      '【系统初筛结果（仅供参考）】',
      '匹配分：' + fmtNum(a.score) + '；结论：' + E.CONCLUSION_LABELS[a.conclusion] + '；原因：' + a.reason,
      '命中关键词：' + (hits.join('、') || '无'),
      '未命中关键词：' + (misses.join('、') || '无'),
      '硬门槛判定：' + a.gates.map(function (g) { return g.label + ' ' + (g.status === 'pass' ? '通过' : g.status === 'fail' ? '未通过' : '待核实') + '（' + g.detail + '）'; }).join('；'),
      '',
      '【候选人简历原文】',
      c.rawText,
      '',
      '【输出要求】',
      '1. 逐条判断硬门槛是否满足；简历没有写明的信息标“待核实”，不要猜测。',
      '2. 所有结论必须引用简历原文作为证据；不得使用性别、年龄、婚育、籍贯、民族等与岗位无关的信息。',
      '3. 按以下结构输出，总字数 400 字以内：',
      '建议结论：通过 / 复核 / 不通过',
      '关键证据：3 条（引用原文）',
      '待核实问题：2 条',
      '建议面试追问：2 条'
    ].join('\n');
  }
  function drawerHtml(c) {
    var a = c.analysis, job = jobById(c.jobId) || activeJob();
    var stale = c.jobUpdatedAt !== job.updatedAt;
    var name = c.name || '未识别候选人';
    var sc = c.aiScreen;
    var stage = STAGE_LABELS[c.stage] ? c.stage : 'imported';

    /* 阶段流与 AI 筛选标注 */
    var historyHtml = (c.stageHistory || []).slice().reverse().slice(0, 6).map(function (h) {
      return '<li><i class="dot sp-bg-' + esc(h.stage) + '"></i><span class="sh-time">' + fmtDateTime(h.at) + '</span><b>' + esc(STAGE_LABELS[h.stage] || h.stage) + '</b><span class="sh-note">' + esc(h.note || '') + '</span></li>';
    }).join('');
    var aiSection = '<section class="drawer-section stage-section"><div class="ds-head"><h4>阶段与 AI 筛选标注</h4><span class="ds-note">阶段：已导入 → 待筛选 → 人工复核 → 推荐中</span></div>' +
      stageTrail(c) +
      (sc
        ? '<div class="drawer-ai-box"><div class="dai-head">' + matchTagPill(sc.tag) + '<b class="dai-score">' + fmtNum(sc.score) + ' 分</b><span class="dai-time">盘点于 ' + fmtDateTime(sc.at) + (sc.profileUpdatedAt !== job.updatedAt ? ' · 画像已更新，建议重新盘点' : '') + '</span></div>' + checklistHtml(sc.checklist) + '</div>'
        : '<div class="drawer-ai-box empty"><p class="muted-note">这份简历还没有按人才画像逐条盘点。点下方「立即 AI 筛选」：系统会对照画像的硬门槛、五层关键词、排除词与风险项逐条盘点，给出匹配标签，并自动沉淀到人才库。</p><button type="button" class="btn btn-soft btn-sm" data-action="screen-one">立即 AI 筛选</button></div>') +
      (c.aiScreen && c.aiScreen.profileUpdatedAt !== job.updatedAt ? '<button type="button" class="btn btn-amber btn-sm" data-action="screen-one">按当前画像重新盘点</button>' : '') +
      '<div class="stage-history"><div class="sh-title">阶段记录</div><ul class="sh-list">' + (historyHtml || '<li class="muted">暂无记录</li>') + '</ul></div>' +
      '</section>';

    /* 评分构成 */
    var compHtml = a.layers.map(function (l) {
      var w = Math.max(0, Math.min(100, l.score));
      var meta = l.count === 0
        ? '本层未配置关键词'
        : '命中 ' + l.hitCount + '/' + l.count + ' 项 · 层得分 ' + fmtNum(l.score) + ' · 权重 ' + fmtNum(l.weight) + '%' + (Math.abs(l.weight - l.normWeight) > 0.05 || l.weight !== l.normWeight ? '（归一后 ' + fmtNum(l.normWeight) + '%）' : '');
      return '<div class="comp-row">' +
        '<div class="comp-head"><span class="comp-name"><i class="dot layer-' + l.id + '"></i>' + l.name + '</span><span class="comp-meta">' + meta + '</span><span class="comp-points">' + (l.count ? '+' + fmtNum(l.contribution) : '—') + '</span></div>' +
        '<div class="bar"><i class="layer-bg-' + l.id + '" style="width:' + (l.count ? Math.max(l.score > 0 ? 3 : 0, w) : 0) + '%"></i></div>' +
        '</div>';
    }).join('');

    /* 硬门槛 */
    var gatesHtml;
    if (!a.gates.length) gatesHtml = '<p class="muted-note">该岗位未设置硬门槛。</p>';
    else {
      gatesHtml = '<ul class="gate-list">' + a.gates.map(function (g) {
        var st = g.status === 'pass' ? '<span class="gate-status ok">通过</span>' : g.status === 'fail' ? '<span class="gate-status bad">未通过</span>' : '<span class="gate-status warn">待核实</span>';
        return '<li><span class="gate-name">' + esc(g.label) + '</span><span class="gate-detail">' + esc(g.detail) + '</span>' + st + '</li>';
      }).join('') + '</ul>';
    }

    /* 证据链 */
    var evLayers = a.layers.filter(function (l) { return l.count > 0; });
    var evHtml = evLayers.length ? evLayers.map(function (l) {
      var hitsHtml = l.hits.length ? l.hits.map(function (h) {
        var synNote = h.isRegex ? '正则命中：' + h.matchedTerm : (String(h.matchedTerm || '').toLowerCase() !== String(h.text).toLowerCase() ? '同义词「' + h.matchedTerm + '」' : '');
        return '<div class="ev-item">' +
          '<div class="ev-head"><span class="kw' + (h.isRegex ? ' kw-regex' : '') + '">' + esc(h.isRegex ? '正则：' + h.text.slice(3) : h.text) + '</span>' +
          '<span class="ev-weight">权重 ' + h.weight + '</span>' + (synNote ? '<span class="ev-syn">' + esc(synNote) + '</span>' : '') + '</div>' +
          '<p class="ev-quote">' + highlight(h.evidence, h.matchedTerm) + '</p>' +
          '</div>';
      }).join('') : '<p class="muted-note">本层没有命中关键词。</p>';
      var missHtml = l.missed.length ? '<div class="missed-row"><span class="missed-label">未命中</span>' + l.missed.map(function (m) {
        return '<span class="kw-miss">' + esc(E.kwLabel(m.text)) + '</span>';
      }).join('') + '</div>' : '';
      return '<div class="ev-layer">' +
        '<div class="ev-layer-head"><b><i class="dot layer-' + l.id + '"></i>' + l.name + '</b><span>命中 ' + l.hitCount + '/' + l.count + '</span></div>' +
        hitsHtml + missHtml +
        '</div>';
    }).join('') : '<p class="muted-note">该岗位尚未配置关键词。</p>';

    /* 风险与提示 */
    var risks = [];
    if (stale) risks.push({ level: 'warn', title: '画像已更新', text: '岗位画像在这份简历导入后有修改，当前结果基于旧版画像；建议重新评分后再做最终判断。' });
    (a.exclusionHits || []).forEach(function (h) {
      risks.push({ level: 'bad', title: '排除词命中：' + h.text, text: '“' + h.evidence + '”（每条扣 ' + E.EXCLUDE_PENALTY_PER_HIT + ' 分，结论最高为复核）' });
    });
    (a.negated || []).forEach(function (n) {
      risks.push({ level: 'info', title: '否定表述未计入：' + n.text, text: '“' + n.evidence + '”（出现在否定语境，不作为命中证据）' });
    });
    (a.gates || []).filter(function (g) { return g.status === 'unknown'; }).forEach(function (g) {
      risks.push({ level: 'warn', title: g.label + '待核实', text: g.detail + '；建议向候选人确认后再推进。' });
    });
    var riskHtml = risks.length ? '<ul class="risk-list">' + risks.map(function (r) {
      return '<li class="risk-' + r.level + '"><b>' + esc(r.title) + '</b><span>' + esc(r.text) + '</span></li>';
    }).join('') + '</ul>' : '<p class="muted-note">未发现排除词命中、否定表述或待核实门槛。</p>';

    /* 人工复核 */
    var decisions = [['pending', '未处理'], ['pass', '确认通过'], ['hold', '待定'], ['reject', '确认淘汰']];
    var decHtml = '<div class="decision-seg" role="group" aria-label="人工复核结论">' + decisions.map(function (d) {
      return '<button type="button" class="decision-btn' + (ui.drawerDecision === d[0] ? ' active' : '') + '" data-decision="' + d[0] + '">' + d[1] + '</button>';
    }).join('') + '</div>' +
      '<textarea class="textarea" id="drawer-note" rows="2" placeholder="复核备注（选填）：记录判断依据、待核实问题或面试建议">' + esc(ui.drawerNote || '') + '</textarea>' +
      '<div class="decision-meta">' + (c.decisionAt ? '上次人工处理：' + fmtDateTime(c.decisionAt) : '尚未人工处理') + ' · 人工结论只记录决策，不改变 AI 分数</div>' +
      '<button type="button" class="btn btn-primary block" data-action="save-decision">保存复核结论</button>';

    return '<div class="drawer-head">' +
      '<div class="drawer-topline"><span class="eyebrow">候选人档案</span><button type="button" class="icon-btn" data-action="close-drawer" aria-label="关闭档案">×</button></div>' +
      '<input class="drawer-name" type="text" value="' + esc(name) + '" maxlength="30" title="可直接修改姓名" aria-label="候选人姓名">' +
      '<div class="drawer-meta">' + esc(SOURCE_LABELS[c.source] || c.source) + (c.source === 'paste' ? '' : ' · ' + c.fileName) + ' · 导入于 ' + fmtDateTime(c.importedAt) + (c.source === 'sample' ? ' · 示例数据' : '') + '</div>' +
      (stale ? '<div class="drawer-stale">画像已更新，此结果基于旧版画像</div>' : '') +
      '</div>' +
      '<div class="drawer-body">' +
      aiSection +
      '<section class="score-panel">' +
      '<div class="ring-wrap">' + ringSvg(a.score, a.conclusion) + '<div class="ring-center"><b>' + fmtNum(a.score) + '</b><small>匹配分</small></div></div>' +
      '<div class="score-main"><div class="score-top">' + conclusionPill(a.conclusion, 'pill-on-dark') + '<span class="score-reason">' + esc(a.reason) + '</span></div>' +
      '<div class="score-formula">' + (a.penalty > 0 ? '基础分 ' + fmtNum(a.baseScore) + ' − 排除词扣分 ' + a.penalty + ' = ' + fmtNum(a.score) + '；' : '基础分 ' + fmtNum(a.baseScore) + '（各层加权归一）；') + '通过线 ' + a.thresholds.pass + ' · 复核线 ' + a.thresholds.review + '</div></div>' +
      '</section>' +
      '<section class="drawer-section"><div class="ds-head"><h4>候选人信息</h4><span class="ds-note">仅展示与招聘相关的信息，联系方式已脱敏</span><button type="button" class="btn btn-ghost btn-sm" data-action="edit-corrections">校正信息</button></div>' +
      '<div class="info-grid">' +
      '<div class="info-item"><span>工作年限</span><b>' + (a.extracted.years == null ? '简历未写明' : a.extracted.years + ' 年') + '</b></div>' +
      '<div class="info-item"><span>最高学历</span><b>' + (a.extracted.education ? a.extracted.education.label : '简历未提及') + '</b></div>' +
      '<div class="info-item"><span>年龄（不参与评分）</span><b>' + (a.extracted.age == null ? '简历未识别' : a.extracted.age + ' 岁') + '</b></div>' +
      '<div class="info-item"><span>当前阶段</span><b>' + (STAGE_LABELS[stage] || '已导入') + '</b></div>' +
      '<div class="info-item"><span>来源渠道</span><b>' + esc(c.channel || '未标记') + '</b></div>' +
      (c.corrections && Object.keys(c.corrections).length ? '<div class="info-item"><span>人工校正</span><b class="corr-flag">已校正（' + esc(Object.keys(c.corrections).filter(function (k) { return c.corrections[k] !== '' && c.corrections[k] != null; }).join('、')) + '）</b></div>' : '') +
      '<div class="info-item"><span>手机</span><b>' + esc(E.maskPhone(a.extracted.phone)) + '</b></div>' +
      '<div class="info-item"><span>邮箱</span><b>' + esc(E.maskEmail(a.extracted.email)) + '</b></div>' +
      '<div class="info-item"><span>关键词命中</span><b>' + a.hitCount + ' / ' + a.keywordCount + ' 个</b></div>' +
      '<div class="info-item"><span>当前人工结论</span><b>' + E.DECISION_LABELS[c.decision || 'pending'] + '</b></div>' +
      '<div class="info-item span-2"><span>技能标签</span><div class="skill-cell">' + skillChips(a.extracted.skills) + '</div></div>' +
      '</div></section>' +
      '<section class="drawer-section"><div class="ds-head"><h4>评分构成</h4><span class="ds-note">各层得分按权重加权，满分 100</span></div>' + compHtml + '</section>' +
      '<section class="drawer-section"><div class="ds-head"><h4>硬门槛</h4><span class="ds-note">未通过一票否决；待核实最多进入复核</span></div>' + gatesHtml + '</section>' +
      '<section class="drawer-section"><div class="ds-head"><h4>匹配理由与不匹配项</h4><span class="ds-note">按人才画像逐条输出，供 HR 复核</span></div>' + explainHtml(a, job) + '</section>' +
      '<section class="drawer-section"><div class="ds-head"><h4>关键词命中证据</h4><span class="ds-note">只认简历原文中出现的表述</span></div>' + evHtml + '</section>' +
      '<section class="drawer-section"><div class="ds-head"><h4>风险与提示</h4></div>' + riskHtml + '</section>' +
      '<section class="drawer-section decision-section"><div class="ds-head"><h4>人工复核</h4><span class="ds-note">HR 决策留痕，可随时修改</span></div>' + decHtml + '</section>' +
      '</div>' +
      '<div class="drawer-foot">' +
      (stage === 'imported' ? '<button type="button" class="btn btn-primary btn-sm" data-action="queue-candidate">加入待筛选</button>' : '') +
      (stage === 'queued' ? '<button type="button" class="btn btn-primary btn-sm" data-action="screen-one">开始 AI 筛选</button>' : '') +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="copy-prompt">复制 AI 复核提示词</button><button type="button" class="btn btn-ghost btn-sm danger-text" data-action="delete-candidate">删除这份简历</button></div>';
  }
  function openDrawer(id) {
    var cand = state.candidates.filter(function (c) { return c.id === id; })[0]; if (!cand) return;
    ui.drawerId = id; ui.drawerDecision = cand.decision || 'pending'; ui.drawerNote = cand.decisionNote || '';
    drawerEl.innerHTML = drawerHtml(cand);
    drawerEl.hidden = false;
    drawerOverlay.hidden = false;
    document.body.classList.add('no-scroll');
  }
  function closeDrawer() {
    if (drawerEl) drawerEl.hidden = true;
    if (drawerOverlay) drawerOverlay.hidden = true;
    ui.drawerId = null; ui.drawerDecision = 'pending'; ui.drawerNote = '';
    if (modalRoot && modalRoot.hidden) document.body.classList.remove('no-scroll');
  }
  function refreshUnderDrawer() {
    if (ui.view === 'pool') { renderPoolFilters(); renderPoolTable(); renderPoolStale(); }
    else if (ui.view === 'overview') renderOverview();
    else if (ui.view === 'audit') renderAudit();
    else if (ui.view !== 'profile' && ui.view !== 'import') renderCurrent();
    renderSidebar();
  }
  function saveDecision() {
    var c = currentDrawerCandidate(); if (!c) return;
    var d = ui.drawerDecision || 'pending';
    var prev = c.decision || 'pending';
    c.decision = d; c.decisionNote = String(ui.drawerNote || '').trim();
    c.decisionAt = d === 'pending' ? '' : new Date().toISOString();
    var moved = '';
    if (d === 'pass' && pushStage(c, 'recommended', '人工复核确认通过，进入推荐流程')) moved = '，已进入「推荐中」';
    else if (prev === 'pass' && d !== 'pass' && c.stage === 'recommended' && pushStage(c, 'review', '人工复核修改结论为「' + E.DECISION_LABELS[d] + '」，退回人工复核')) moved = '，已退回「人工复核」';
    addLog('人工复核', c.name, E.DECISION_LABELS[d] + (c.decisionNote ? '；备注：' + c.decisionNote.slice(0, 80) : '') + moved);
    persist();
    drawerEl.innerHTML = drawerHtml(c);
    ui.drawerDecision = c.decision || 'pending'; ui.drawerNote = c.decisionNote || '';
    refreshUnderDrawer();
    toast('复核结论已保存' + moved, 'success');
  }
  function renameCandidate(input) {
    var c = currentDrawerCandidate(); if (!c) return;
    var v = String(input.value || '').trim();
    if (!v) { input.value = c.name; toast('姓名不能为空', 'info'); return; }
    if (v === c.name) return;
    var old = c.name; c.name = v.slice(0, 30);
    addLog('重命名候选人', c.name, '原名称：' + old);
    persist(); refreshUnderDrawer();
  }
  function confirmDeleteCandidate() {
    var c = currentDrawerCandidate(); if (!c) return;
    confirmDialog({
      title: '删除候选人记录', danger: true, confirmLabel: '删除记录',
      html: '<p>将删除「<b>' + esc(c.name) + '</b>」的本地档案，包括保存的简历原文、评分证据与人工复核记录，<b>不可恢复</b>。</p><p class="confirm-sub">如果只是不推进该候选人，建议用「确认淘汰」记录决策而不是删除。</p>',
      onConfirm: function () {
        var name = c.name;
        state.candidates = state.candidates.filter(function (x) { return x.id !== c.id; });
        addLog('删除候选人', name, '删除简历原文与复核记录');
        persist(); closeDrawer(); refreshUnderDrawer();
        toast('已删除候选人「' + name + '」', 'success');
      }
    });
  }
  function copyCandidatePrompt() {
    var c = currentDrawerCandidate(); if (!c) return;
    var job = jobById(c.jobId) || activeJob();
    var prompt = buildCandidatePrompt(c, job);
    copyText(prompt).then(function (ok) {
      if (ok) { addLog('复制 AI 复核提示词', c.name, '岗位：' + job.name); persist(); toast('复核提示词已复制，可粘贴到任意 AI 助手做二次复核', 'success'); }
      else showTextModal('AI 复核提示词（请手动复制）', prompt);
    });
  }

  /* ---------------- 视图五：抽检审计 ---------------- */

  function collectAnomalies(cands, job) {
    var list = [];
    cands.forEach(function (c) {
      var a = c.analysis;
      if (c.jobUpdatedAt !== job.updatedAt) list.push({ candidateId: c.id, name: c.name, type: '画像已更新', level: 'warn', detail: '筛选结果基于旧版画像，需重新评分后再抽检' });
      if (!c.name || c.name === '未识别候选人') list.push({ candidateId: c.id, name: c.name || '—', type: '姓名未识别', level: 'info', detail: '建议在候选人档案中直接补充姓名，便于后续导出与沟通' });
      if (a.conclusion === 'pass' && a.hitCount <= 2 && a.keywordCount >= 6) list.push({ candidateId: c.id, name: c.name, type: '高分低证据', level: 'warn', detail: '匹配分 ' + fmtNum(a.score) + '，但仅命中 ' + a.hitCount + ' 个关键词，建议人工核对原文' });
      if (a.gateStats && a.gateStats.unknown > 0) {
        var labels = a.gates.filter(function (g) { return g.status === 'unknown'; }).map(function (g) { return g.label; });
        list.push({ candidateId: c.id, name: c.name, type: '门槛待核实', level: 'info', detail: labels.join('、') + ' 信息不足，保持复核档；不宜直接淘汰' });
      }
    });
    return list;
  }
  function computeAudit(job, cands) {
    var n = cands.length;
    var dist = { pass: 0, review: 0, reject: 0 };
    var processed = 0, passConfirmed = 0, reviewPending = 0, stale = 0, unknownCand = 0, negatedCount = 0, sampleCount = 0, evidenceSum = 0;
    cands.forEach(function (c) {
      var a = c.analysis;
      dist[a.conclusion] = (dist[a.conclusion] || 0) + 1;
      if ((c.decision || 'pending') !== 'pending') processed++;
      if (a.conclusion === 'pass' && c.decision === 'pass') passConfirmed++;
      if (a.conclusion === 'review' && (c.decision || 'pending') === 'pending') reviewPending++;
      if (c.jobUpdatedAt !== job.updatedAt) stale++;
      if (a.gateStats && a.gateStats.unknown > 0) unknownCand++;
      negatedCount += (a.negated || []).length;
      if (c.source === 'sample') sampleCount++;
      evidenceSum += (a.hitCount || 0);
    });
    var v = E.validateJob(job);
    var mustKws = (job.keywords.must || []).filter(function (k) { return k && String(k.text || '').trim(); }).length;
    var emptyLayers = E.LAYER_IDS.filter(function (id) {
      return !(job.keywords[id] || []).some(function (k) { return k && String(k.text || '').trim(); });
    }).map(function (id) { return E.LAYERS_BY_ID[id].name; });
    return {
      n: n, dist: dist,
      passRate: n ? round1(dist.pass / n * 100) : 0,
      reviewRate: n ? round1(dist.review / n * 100) : 0,
      rejectRate: n ? round1(dist.reject / n * 100) : 0,
      processed: processed, processedRate: n ? Math.round(processed / n * 100) : 0,
      passConfirmed: passConfirmed, reviewPending: reviewPending,
      stale: stale, unknownCand: unknownCand, negatedCount: negatedCount, sampleCount: sampleCount,
      avgEvidence: n ? round1(evidenceSum / n) : 0,
      validation: v, kwCount: countKeywords(job), mustCount: mustKws, emptyLayers: emptyLayers,
      prohibited: v.prohibited || [], anomalies: collectAnomalies(cands, job)
    };
  }
  function reviewRateMeta(n, rate) {
    if (!n) return { cls: 'neutral', label: '暂无样本', text: '导入简历后生成比例' };
    if (n < 10) return { cls: rate >= 20 && rate <= 30 ? 'ok' : 'warn', label: '样本 ' + n + ' 份', text: '样本少于 10 份，复核档占比仅供参考（参考区间 20%–30%）' };
    if (rate > 30) return { cls: 'warn', label: '偏高', text: '复核档占比高于 20%–30% 参考区间' };
    if (rate < 20) return { cls: 'warn', label: '偏低', text: '复核档占比低于 20%–30% 参考区间' };
    return { cls: 'ok', label: '区间内', text: '复核档占比处于 20%–30% 参考区间' };
  }
  function buildAuditReportText(job, cands, s) {
    var th = E.normalizeThresholds(job.thresholds);
    var lines = [];
    var rMeta = reviewRateMeta(s.n, s.reviewRate);
    lines.push('# 招聘初筛周度抽检报告');
    lines.push('');
    lines.push('- 岗位：' + job.name + (job.dept ? '（' + job.dept + '）' : ''));
    lines.push('- 生成时间：' + fmtDateTime(new Date().toISOString()));
    lines.push('- 样本量：' + s.n + ' 份' + (s.sampleCount ? '（其中示例数据 ' + s.sampleCount + ' 份）' : ''));
    lines.push('- 规则版本：画像更新于 ' + fmtDateTime(job.updatedAt) + ' · 引擎 v' + E.version);
    lines.push('- 分数线：通过线 ' + th.pass + ' 分 · 复核线 ' + th.review + ' 分');
    lines.push('');
    lines.push('## 一、结论结构');
    lines.push('');
    lines.push('| 结论 | 数量 | 占比 |');
    lines.push('|---|---|---|');
    lines.push('| 通过 | ' + s.dist.pass + ' | ' + s.passRate + '% |');
    lines.push('| 复核 | ' + s.dist.review + ' | ' + s.reviewRate + '% |');
    lines.push('| 不通过 | ' + s.dist.reject + ' | ' + s.rejectRate + '% |');
    lines.push('');
    lines.push('- 复核档占比：' + s.reviewRate + '%（' + rMeta.text + '）');
    lines.push('- 人工复核进度：' + s.processed + '/' + s.n + ' 已处理（' + s.processedRate + '%）；待处理复核档 ' + s.reviewPending + ' 份；通过档已确认 ' + s.passConfirmed + '/' + s.dist.pass + ' 份');
    lines.push('');
    lines.push('## 二、规则体检');
    lines.push('');
    lines.push('- 评分权重合计：' + fmtNum(s.validation.weightTotal || 0) + '%' + (Math.abs((s.validation.weightTotal || 0) - 100) > 0.001 ? '（保存时已按比例归一）' : ''));
    lines.push('- 关键词总数：' + s.kwCount + ' 个；必备技能 ' + s.mustCount + ' 项，要求' + (s.mustCount ? (Number(job.gates.mustMin) > 0 ? '至少命中 ' + Math.min(Number(job.gates.mustMin), s.mustCount) + ' 项' : '全部命中') : '未配置'));
    if (s.emptyLayers.length) lines.push('- 未配置关键词的层：' + s.emptyLayers.join('、'));
    lines.push('- 禁用维度词扫描（性别 / 年龄 / 婚育 / 籍贯等）：' + (s.prohibited.length ? '发现 ' + s.prohibited.join('、') + '，请立即删除' : '未发现'));
    lines.push('- 排除词：' + ((job.exclude || []).length ? job.exclude.join('、') : '无') + '（命中每条扣 ' + E.EXCLUDE_PENALTY_PER_HIT + ' 分，最多 ' + E.EXCLUDE_PENALTY_CAP + ' 分，且结论最高为复核）');
    lines.push('- 否定式表述：' + s.negatedCount + ' 处已自动排除（如“未使用过…”，不计为命中）');
    lines.push('- 待重算候选人：' + s.stale + ' 份' + (s.stale ? '（画像在导入后有修改）' : ''));
    lines.push('- 画像校验：' + (s.validation.errors.length ? s.validation.errors.length + ' 项错误：' + s.validation.errors.join('；') : (s.validation.warnings.length ? '无错误，' + s.validation.warnings.length + ' 项提醒（' + s.validation.warnings.join('；') + '）' : '无错误无提醒')));
    lines.push('');
    lines.push('## 三、异常与待核实清单');
    lines.push('');
    if (!s.anomalies.length) lines.push('- 未发现异常项。');
    s.anomalies.forEach(function (an) { lines.push('- **' + an.type + '**｜' + an.name + '：' + an.detail); });
    lines.push('');
    lines.push('## 四、优先人工抽检名单');
    lines.push('');
    var reviewAll = cands.filter(function (c) { return c.analysis.conclusion === 'review'; }).sort(function (a, b) { return b.analysis.score - a.analysis.score; });
    lines.push('1. 复核档全部（' + reviewAll.length + ' 份）：' + (reviewAll.length ? reviewAll.map(function (c) { return c.name + '（' + fmtNum(c.analysis.score) + ' 分，' + ((c.decision || 'pending') === 'pending' ? '未处理' : E.DECISION_LABELS[c.decision]) + '）'; }).join('、') : '无'));
    var passFew = cands.filter(function (c) { return c.analysis.conclusion === 'pass'; }).sort(function (a, b) { return a.analysis.hitCount - b.analysis.hitCount; }).slice(0, 3);
    lines.push('2. 通过档中命中关键词最少的候选人：' + (passFew.length ? passFew.map(function (c) { return c.name + '（命中 ' + c.analysis.hitCount + ' 个关键词，' + fmtNum(c.analysis.score) + ' 分）'; }).join('、') : '无'));
    lines.push('');
    lines.push('> 抽检重点：分数高但命中证据少的简历，先核对原文证据，再决定是否推进面试。');
    lines.push('');
    lines.push('## 五、下周调整建议');
    lines.push('');
    var tips = [];
    if (!s.n) tips.push('当前岗位尚无候选人，先导入简历再生成报告。');
    if (s.stale > 0) tips.push('有 ' + s.stale + ' 份结果基于旧版画像，先到候选人池点击「重新评分」再抽检。');
    if (s.n && s.dist.review === 0) tips.push('复核档为 0：缓冲偏少，建议上调通过线 3–5 分或增加至少一项必备技能要求，让边界候选人进入人工复核。');
    if (s.n >= 10 && s.reviewRate > 30) tips.push('复核档占比 ' + s.reviewRate + '% 高于 30%：通过线或关键词区分度可能不足，建议上调通过线或补充区分度更高的关键词/同义词。');
    if (s.n >= 10 && s.reviewRate < 20 && s.dist.review > 0) tips.push('复核档占比 ' + s.reviewRate + '% 低于 20%：建议上调通过线 3–5 分，或收紧必备技能最低命中数，保留更多人工复核缓冲。');
    if (s.passRate > 50) tips.push('通过率 ' + s.passRate + '% 偏高：建议提高必备技能最低命中数或通过线，避免初筛失去区分度。');
    if (s.unknownCand > 0) tips.push('有 ' + s.unknownCand + ' 位候选人因门槛信息无法判定进入复核：可在投递引导中提醒候选人写明学历与工作年限，或在复核时电话确认。');
    if (s.negatedCount > 0) tips.push('有 ' + s.negatedCount + ' 处关键词以否定形式出现并已自动排除；如发现同义词误伤或漏检，请先调整对应关键词的同义词，再保存画像并重新评分。');
    if (!tips.length) tips.push('本周画像结构与结论分布未见明显异常，保持每 1–2 周抽检一次；优先人工抽查通过档中命中证据较少的简历。');
    tips.slice(0, 4).forEach(function (t) { lines.push('- ' + t); });
    lines.push('');
    lines.push('---');
    lines.push('说明：本报告由「初筛台」在本机根据当前岗位画像与候选人池自动生成；示例数据不计入真实招聘统计。');
    return lines.join('\n');
  }
  function generateAuditReport() {
    var job = activeJob(), cands = activeCandidates(), s = computeAudit(job, cands);
    ui.auditReport = { jobId: job.id, at: new Date().toISOString(), text: buildAuditReportText(job, cands, s) };
    if (ui.view === 'audit') renderAudit();
  }
  function renderAudit() {
    var job = activeJob(), cands = activeCandidates(), s = computeAudit(job, cands);
    var th = E.normalizeThresholds(job.thresholds);
    var rMeta = reviewRateMeta(s.n, s.reviewRate);
    var v = s.validation;
    var report = (ui.auditReport && ui.auditReport.jobId === job.id) ? ui.auditReport : null;
    var profilePill = v.errors.length ? '<span class="pill pill-reject">' + v.errors.length + ' 项错误</span>' : (v.warnings.length ? '<span class="pill pill-review">' + v.warnings.length + ' 项提醒</span>' : '<span class="pill pill-pass">结构正常</span>');
    var compliancePill = (s.prohibited.length || v.errors.length) ? '<span class="pill pill-reject">需处理</span>' : '<span class="pill pill-pass">检查通过</span>';
    var logRows = state.log.slice(-30).reverse().map(function (l) {
      return '<tr><td class="log-time">' + fmtDateTime(l.at) + '</td><td><span class="log-action">' + esc(l.action) + '</span></td><td>' + esc(l.target) + '</td><td class="log-detail">' + esc(l.detail) + '</td></tr>';
    }).join('');

    viewEl.innerHTML = pageHead('10 / 抽检审计', '抽检审计', '用可复核的方式相信结果：先看结论结构与画像健康度，再按异常清单与抽检名单逐条核对原文证据。', '') +
      (s.sampleCount ? '<div class="sample-banner"><span>当前样本含 ' + s.sampleCount + ' 份虚构示例简历；正式汇报前建议移除示例数据或改用真实候选人。</span><button type="button" class="link-btn" data-action="remove-samples">移除示例简历</button></div>' : '') +
      '<div class="audit-grid">' +
      '<section class="card audit-stat">' +
      '<div class="audit-stat-head"><span class="audit-stat-label">结论结构</span><span class="pill ' + (rMeta.cls === 'ok' ? 'pill-pass' : rMeta.cls === 'neutral' ? 'pill-neutral' : 'pill-review') + '">复核率 ' + fmtNum(s.reviewRate) + '% · ' + rMeta.label + '</span></div>' +
      '<div class="dist-row">' +
      '<div class="dist-box pass"><b>' + s.dist.pass + '</b><span>通过</span><em>' + fmtNum(s.passRate) + '%</em></div>' +
      '<div class="dist-box review"><b>' + s.dist.review + '</b><span>复核</span><em>' + fmtNum(s.reviewRate) + '%</em></div>' +
      '<div class="dist-box reject"><b>' + s.dist.reject + '</b><span>不通过</span><em>' + fmtNum(s.rejectRate) + '%</em></div>' +
      '</div>' +
      '<p class="audit-note">' + esc(rMeta.text) + '</p>' +
      '</section>' +
      '<section class="card audit-stat">' +
      '<div class="audit-stat-head"><span class="audit-stat-label">画像健康</span>' + profilePill + '</div>' +
      '<ul class="kv-list">' +
      '<li><span>权重合计</span><b>' + fmtNum(s.weightTotal) + '%' + (Math.abs(s.weightTotal - 100) > 0.001 ? '（自动归一）' : '') + '</b></li>' +
      '<li><span>关键词总数</span><b>' + s.kwCount + ' 个' + (s.emptyLayers.length ? ' · ' + s.emptyLayers.length + ' 层为空' : '') + '</b></li>' +
      '<li><span>必备技能要求</span><b>' + (s.mustCount ? (Number(job.gates.mustMin) > 0 ? '至少命中 ' + Math.min(Number(job.gates.mustMin), s.mustCount) + '/' + s.mustCount + ' 项' : '全部命中 ' + s.mustCount + ' 项') : '未配置') + '</b></li>' +
      '<li><span>分数线</span><b>通过 ' + th.pass + ' · 复核 ' + th.review + '</b></li>' +
      '</ul>' +
      '</section>' +
      '<section class="card audit-stat">' +
      '<div class="audit-stat-head"><span class="audit-stat-label">规则与合规</span>' + compliancePill + '</div>' +
      '<ul class="kv-list">' +
      '<li><span>禁用维度关键词</span><b>' + (s.prohibited.length ? s.prohibited.length + ' 个' : '未发现') + '</b></li>' +
      '<li><span>排除词</span><b>' + (job.exclude || []).length + ' 条</b></li>' +
      '<li><span>否定式表述</span><b>' + s.negatedCount + ' 处已排除</b></li>' +
      '<li><span>简历数据位置</span><b>云端数据表（团队共享）</b></li>' +
      '</ul>' +
      '</section>' +
      '<section class="card audit-stat">' +
      '<div class="audit-stat-head"><span class="audit-stat-label">人工复核进度</span><span class="pill pill-neutral">' + s.processed + '/' + s.n + ' 已处理</span></div>' +
      '<div class="progress"><i style="width:' + s.processedRate + '%"></i></div>' +
      '<p class="audit-note">待处理复核档 <b>' + s.reviewPending + '</b> 份；通过档已确认 <b>' + s.passConfirmed + '/' + s.dist.pass + '</b> 份；画像更新于 ' + fmtShort(job.updatedAt) + '，待重算 ' + s.stale + ' 份。</p>' +
      '</section>' +
      '</div>' +
      '<section class="card">' +
      '<div class="card-head"><div><h3>异常与待核实清单</h3><p>优先处理会影响筛选准确性或可追溯性的条目。</p></div><span class="card-tag">' + s.anomalies.length + ' 条</span></div>' +
      (s.anomalies.length
        ? '<div class="anomaly-list">' + s.anomalies.map(function (an) {
          return '<div class="anomaly-row"><span class="pill ' + (an.level === 'warn' ? 'pill-review' : an.level === 'bad' ? 'pill-reject' : 'pill-neutral') + '">' + esc(an.type) + '</span><div class="anomaly-main"><b>' + esc(an.name) + '</b><span>' + esc(an.detail) + '</span></div><button type="button" class="btn btn-ghost btn-sm" data-view-candidate="' + esc(an.candidateId) + '">查看档案</button></div>';
        }).join('') + '</div>'
        : emptyNote('未发现异常项', '当前样本没有触发异常规则。')) +
      '</section>' +
      '<section class="card">' +
      '<div class="card-head"><div><h3>周度抽检报告</h3><p>生成可复制、可下载的 Markdown 报告，用于 HR 内部复盘或同步给用人经理。</p></div>' +
      '<div class="card-actions"><button type="button" class="btn btn-primary btn-sm" data-action="generate-report">' + (report ? '刷新报告' : '生成报告') + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="copy-report"' + (report ? '' : ' disabled') + '>复制</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="download-report"' + (report ? '' : ' disabled') + '>下载 .md</button></div></div>' +
      '<pre id="audit-report-pre" class="report-pre"' + (report ? '' : ' hidden') + '>' + (report ? esc(report.text) : '') + '</pre>' +
      (report ? '<p class="field-hint report-meta">生成于 ' + fmtDateTime(report.at) + '；若之后导入新简历或修改画像，请点击「刷新报告」。</p>' : '<p class="mini-empty">点击「生成报告」后在此预览。报告只读取当前岗位的候选人池，不会修改任何数据。</p>') +
      '</section>' +
      '<section class="card log-card">' +
      '<div class="card-head"><div><h3>操作日志</h3><p>只追加不修改；记录动作与摘要，不记录简历原文与完整联系方式。</p></div><div class="card-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="export-log">导出日志 CSV</button></div></div>' +
      (state.log.length
        ? '<div class="table-wrap"><table class="log-table"><thead><tr><th>时间</th><th>动作</th><th>对象</th><th>说明</th></tr></thead><tbody>' + logRows + '</tbody></table></div>'
        : emptyNote('暂无操作记录', '导入简历、保存画像或人工复核后，日志会记录在这里。')) +
      '</section>';
  }
  function copyReport() {
    if (!ui.auditReport) { toast('请先生成报告', 'info'); return; }
    copyText(ui.auditReport.text).then(function (ok) {
      if (ok) toast('抽检报告已复制', 'success'); else showTextModal('抽检报告（请手动复制）', ui.auditReport.text);
    });
  }
  function downloadReport() {
    if (!ui.auditReport) { toast('请先生成报告', 'info'); return; }
    var job = activeJob();
    downloadText(ui.auditReport.text, '初筛抽检报告_' + safeFileName(job.name) + '_' + stamp() + '.md', 'text/markdown');
    toast('报告已下载', 'success');
  }
  function exportLogCSV() {
    var q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    var lines = [['时间', '动作', '对象', '说明'].map(q).join(',')];
    state.log.slice().reverse().forEach(function (l) { lines.push([fmtDateTime(l.at), l.action, l.target, l.detail].map(q).join(',')); });
    downloadText('\uFEFF' + lines.join('\r\n'), '初筛台操作日志_' + stamp() + '.csv', 'text/csv');
    toast('操作日志已导出', 'success');
  }

  /* ---------------- 视图六：系统说明与数据管理 ---------------- */

  function renderAbout() {
    var sampleCount = state.candidates.filter(function (c) { return c.source === 'sample'; }).length;
    var candCount = state.candidates.length;
    viewEl.innerHTML = pageHead('11 / 系统说明', '系统说明与数据管理', '这一页解释系统怎么判断、哪些事不会做、数据存在哪里，以及如何配合提示词手册使用。') +
      '<div class="about-grid">' +
      '<div class="about-main">' +
      '<section class="card">' +
      '<div class="card-head"><div><h3>招聘流水线</h3><p>从需求到推荐共六步，每一步都在页面里固化成可重复执行的步骤。</p></div></div>' +
      '<div class="pipeline">' +
      [['01', '需求提报', '填写岗位、人数、职责与要求，保存为需求提报单。'],
      ['02', '转项目 + JD', '一键转招聘项目：按岗位序列匹配人才画像模板，自动生成画像与 JD 草稿；JD 检查完整度后发布。'],
      ['03', '简历入库', '上传 PDF / DOCX / TXT / 图片简历或粘贴文本：解析姓名、年龄、学历、电话、邮箱与来源渠道，自动去重并打技能标签，进入「已导入」；支持人工校正。'],
      ['04', 'AI 筛选', '把已导入简历加入「待筛选」，按人才画像逐条盘点（硬门槛 / 关键词覆盖 / 排除词 / 风险），给出匹配标签、匹配理由与不匹配项，自动打分排序并沉淀人才库。'],
      ['05', '面试评价', '按画像 AI 生成结构化面试评价表初稿，HR 复核优化后推送部门；可按面试纪要生成初步分析。'],
      ['06', '推荐与渠道', '人工确认通过后进入「推荐中」，阶段流转全程留痕；渠道效果分析按来源统计简历量、通过率与推荐转化。']].map(function (p) {
        return '<div class="pipe-step"><span class="pipe-no">' + p[0] + '</span><div><b>' + p[1] + '</b><p>' + p[2] + '</p></div></div>';
      }).join('') +
      '</div>' +
      '</section>' +
      '<section class="card">' +
      '<div class="card-head"><div><h3>判定规则</h3><p>评分规则可以在「招聘项目 → 岗位信息 → 编辑岗位信息」里调整，改动保存后对之后导入的简历生效。</p></div></div>' +
      '<div class="table-wrap"><table class="rule-table"><tbody>' +
      [['硬门槛', '学历低于要求、工作年限低于要求、必备技能命中数不足任一成立 → 不通过，并在原因中写明未通过项。'],
      ['待核实', '简历未写学历或工作年限时不做推算，标为待核实；其余门槛都满足且分数达到复核线时，结论最高只到「复核」。'],
      ['加权评分', '每层得分 = 该层命中关键词权重之和 ÷ 该层全部关键词权重之和 × 100；总分 = Σ（层得分 × 该层权重占比）。权重合计不是 100% 时按比例归一。'],
      ['必备技能门槛', '必备技能至少命中 N 项：N 填 0 表示全部命中；未命中的必备词仍会拉低必备层的得分。'],
      ['同义词与否定', '关键词与其同义词都算命中；紧邻「无 / 未 / 没有 / 不熟悉 / 未使用过」等否定的表述不计入命中，并会出现在风险提示里。'],
      ['正则关键词', '以 <code>re:</code> 开头按正则匹配，示例：<code>re:\\d+(?:\\.\\d+)?\\s*[%％]</code> 用于识别量化百分比。正则无法替代语义判断，请只用于形态明确的信息。'],
      ['排除词', '每条命中扣 ' + E.EXCLUDE_PENALTY_PER_HIT + ' 分（最多 ' + E.EXCLUDE_PENALTY_CAP + ' 分）；即使分数达到通过线，结论也会降为「复核」，不直接淘汰。'],
      ['分数线', '默认 ≥ 75 通过、60–74 复核、< 60 不通过；在「人才画像 → 分数线」里修改。'],
      ['匹配标签', '精准 ≥ 90 · 高度 ≥ 80 · 部分 ≥ 60 · 低 45–59 · 不匹配 < 45 或硬门槛未通过；门槛待核实、命中排除词或存在否定表述 → 待人工复筛。'],
      ['阶段流转', '已导入 → 待筛选（加入筛选队列）→ 人工复核（AI 筛选完成）→ 推荐中（人工确认通过）。修改结论为待定 / 淘汰会退回人工复核。'],
      ['技能标签', '按内置技能词典（销售 / 市场 / 运营 / 增长 / 行业 / 工具与证书）从简历中识别，仅用于展示与检索，不直接计入分数。']].map(function (r) {
        return '<tr><th>' + r[0] + '</th><td>' + r[1] + '</td></tr>';
      }).join('') +
      '</tbody></table></div>' +
      '</section>' +
      '<section class="card">' +
      '<div class="card-head"><div><h3>合规与隐私边界</h3><p>以下限制写在规则引擎与校验逻辑里，不是口头承诺。</p></div></div>' +
      '<ul class="rule-list">' +
      '<li><b>不参与评分的维度</b>性别、年龄、婚育、籍贯、户籍、民族、身高、颜值等不作为评分、关键词或门槛依据；简历中的年龄仅按需求作为基础信息展示（标注「不参与评分」），请勿作为筛选依据。关键词库、排除词或 JD 中出现这些词时保存 / 发布会被拦截，抽检页也会标红。</li>' +
      '<li><b>不自动外发</b>系统不会自动发送任何邮件、短信或拒信，也不会自动淘汰候选人；所有对外沟通由 HR 确认后人工进行。</li>' +
      '<li><b>脱敏展示</b>手机号与邮箱在页面和导出中默认脱敏；导出 CSV 不含简历原文；完整联系信息只保留在原始简历里。</li>' +
      '<li><b>人工留痕</b>人工复核结论与备注单独记录，不覆盖 AI 分数；每次导入、保存画像、复核都会写入操作日志。</li>' +
      '<li><b>数据云端共享</b>候选人、评分、日志保存在本页关联的云端数据表中，团队成员打开同一链接看到同一份数据；所有修改自动保存，建议仍定期导出备份。</li>' +
      '</ul>' +
      '</section>' +
      '<section class="card">' +
      '<div class="card-head"><div><h3>已知边界与后续迭代</h3></div></div>' +
      '<ul class="rule-list">' +
      '<li><b>多人协作</b>团队成员打开同一链接即可看到同一份云端数据，各自的修改自动保存；他人修改后页面会在约 1 秒内自动刷新。两人同时改同一条记录时，以最后一次保存为准。</li>' +
      '<li><b>文件解析与图片 OCR 依赖网络</b>PDF、DOCX 通过 CDN 加载解析库；图片简历通过 Tesseract 中文 OCR（首次需联网加载语言包）。离线或识别失败时可粘贴文本，或上传后用「校正信息」修正字段；核心评分始终本地完成。扫描件 PDF 若提取不到文字，会提示改用图片 OCR 或粘贴文本。</li>' +
      '<li><b>年限只认明确表述</b>引擎不会根据起止日期推算工作年限，简历没写明时进入复核，避免把「2019 年入职」误算成 19 年经验。</li>' +
      '<li><b>关键词引擎不是大模型</b>它擅长「有据可查」的初筛，不理解复杂语义；同义词需要维护，遇到高分低证据或漏检时可复制「AI 复核提示词」做二次意见，再回来调整画像。JD 检查、匹配标签、AI 筛选、AI 生成画像建议、面试评价表与面试纪要分析同样是本地规则，不是生成式大模型。</li>' +
      '</ul>' +
      '</section>' +
      '</div>' +
      '<aside class="about-side">' +
      '<section class="card side-card">' +
      '<div class="card-head"><h3>数据与备份</h3></div>' +
      '<div class="data-stats">' +
      '<div><b>' + state.jobs.length + '</b><span>人才画像</span></div>' +
      '<div><b>' + state.requisitions.length + '</b><span>招聘需求</span></div>' +
      '<div><b>' + state.projects.length + '</b><span>招聘项目</span></div>' +
      '<div><b>' + state.jds.length + '</b><span>JD</span></div>' +
      '<div><b>' + candCount + '</b><span>简历</span></div>' +
      '<div><b>' + state.talents.length + '</b><span>人才库</span></div>' +
      '<div><b>' + sampleCount + '</b><span>其中示例</span></div>' +
      '<div><b>' + state.interviewForms.length + '</b><span>面试评价表</span></div>' +
      '<div><b>' + state.interviewNotes.length + '</b><span>纪要分析</span></div>' +
      '<div><b>' + state.log.length + '</b><span>操作日志</span></div>' +
      '</div>' +
      '<p class="field-hint">' + (db ? '已连接云端数据表。数据保存在团队共享的云端表格中，修改自动同步；建议每周仍导出一次备份。' : '云端数据源未连接，修改无法保存。') + '</p>' +
      '<div class="side-btn-stack">' +
      '<button type="button" class="btn btn-primary block" data-action="export-backup">导出备份（JSON）</button>' +
      '<button type="button" class="btn btn-ghost block" data-action="import-backup">导入备份（覆盖云端）</button>' +
      '<button type="button" class="btn btn-ghost block" data-action="merge-backup">合并导入备份（补充缺失记录）</button>' +
      '<button type="button" class="btn btn-ghost block" data-action="remove-samples"' + (sampleCount ? '' : ' disabled') + '>移除示例简历' + (sampleCount ? '（' + sampleCount + '）' : '') + '</button>' +
      '<button type="button" class="btn btn-ghost block danger-text" data-action="reset-all">清空全部数据并重置</button>' +
      '</div>' +
      '<p class="field-hint">备份文件包含招聘需求、项目、JD、人才画像、候选人记录与简历原文，请像对待简历原件一样妥善保管，不要随意外发。</p>' +
      '</section>' +
      '<section class="card side-card">' +
      '<div class="card-head"><h3>与提示词手册的配合</h3></div>' +
      '<div class="map-list">' +
      [['P1', '岗位画像与关键词库', '「招聘项目 → 岗位信息 → 编辑岗位信息」；需求转项目时按岗位序列套用模板'],
      ['P2–P3', '解析与单份评分', '导入即自动解析并打技能标签；需要二次意见时复制「AI 复核提示词」'],
      ['P4', '批量汇总与排序', '简历资源池的筛选 / 排序，以及人工复核与 AI 筛选中心'],
      ['P5', '表格字段级提示词', '可把字段提示词用于飞书多维表格 / WPS 的 AI 字段'],
      ['P6', '跟进话术', '当前版本不自动发送，下一步可接入消息草稿'],
      ['P7', '每周抽检审计', '抽检审计页生成报告与异常清单']].map(function (m) {
        return '<div class="map-row"><span class="map-code">' + m[0] + '</span><div><b>' + m[1] + '</b><small>' + m[2] + '</small></div></div>';
      }).join('') +
      '</div>' +
      '<p class="field-hint">先把本工作台用起来，再把需要 AI 语义判断的环节交给提示词；两者共用同一份岗位画像与关键词库。</p>' +
      '</section>' +
      '<section class="card side-card">' +
      '<div class="card-head"><h3>版本</h3></div>' +
      '<div class="version-box"><b>初筛台 v3.0</b><span>规则引擎 v' + E.version + ' · 云端数据表共享 + 浏览器本地计算</span><span>构建日期：2026-12-23</span></div>' +
      '</section>' +
      '</aside>' +
      '</div>';
  }
  function exportBackup() {
    var payload = { format: 'chushaitai-backup', version: 3, exportedAt: new Date().toISOString(), state: state };
    downloadText(JSON.stringify(payload, null, 2), '初筛台备份_' + stamp() + '.json', 'application/json');
    addLog('导出备份', '全量数据', '画像 ' + state.jobs.length + ' 个；需求 ' + state.requisitions.length + ' · 项目 ' + state.projects.length + ' · JD ' + state.jds.length + '；简历 ' + state.candidates.length + ' 份；人才库 ' + state.talents.length);
    persist();
    toast('备份已导出（含简历原文，请妥善保管）', 'success');
  }
  function handleImportBackupFile(file, mode) {
    if (!file) return;
    var isMerge = mode === 'merge';
    var reader = new FileReader();
    reader.onload = function () {
      var incoming;
      try {
        var parsed = JSON.parse(String(reader.result || ''));
        incoming = parsed && parsed.state ? parsed.state : parsed;
        var err = validateBackupState(incoming);
        if (err) throw new Error(err);
      } catch (e) { toast('备份导入失败：' + (e && e.message ? e.message : '文件不是有效的 JSON'), 'error'); return; }
      var jN = incoming.jobs.length, cN = incoming.candidates.length;
      if (isMerge) {
        confirmDialog({
          title: '合并导入备份', confirmLabel: '合并到云端',
          html: '<p>备份文件：<b>' + esc(file.name) + '</b></p><p>包含 <b>' + jN + '</b> 个岗位画像、<b>' + cN + '</b> 份候选人记录。合并只补充云端缺少的记录，<b>不会覆盖或删除</b>云端已有记录。</p>',
          onConfirm: function () {
            var merged = normalizeState(incoming);
            var added = mergeStateInto(merged);
            addLog('合并导入备份', file.name, '新增 ' + added + ' 条记录；云端现有岗位 ' + state.jobs.length + ' 个、候选人 ' + state.candidates.length + ' 份');
            persist();
            resetUiAfterDataChange();
            renderSidebar(); renderCurrent();
            toast('合并完成，新增 ' + added + ' 条记录', 'success');
          }
        });
        return;
      }
      confirmDialog({
        title: '导入备份并覆盖当前数据', danger: true, confirmLabel: '覆盖并导入',
        html: '<p>备份文件：<b>' + esc(file.name) + '</b></p><p>包含 <b>' + jN + '</b> 个岗位画像、<b>' + cN + '</b> 份候选人记录。导入后将<b>覆盖云端当前全部数据</b>且不可恢复；建议先导出当前数据作为备份。</p>',
        onConfirm: function () {
          state = normalizeState(incoming);
          addLog('导入备份', file.name, '岗位 ' + state.jobs.length + ' 个；候选人 ' + state.candidates.length + ' 份');
          persist();
          resetUiAfterDataChange();
          renderSidebar(); renderCurrent();
          toast('备份已导入，共 ' + state.jobs.length + ' 个岗位、' + state.candidates.length + ' 份候选人', 'success');
        }
      });
    };
    reader.onerror = function () { toast('读取备份文件失败，请重试', 'error'); };
    reader.readAsText(file);
  }
  function resetUiAfterDataChange() {
    draftJob = null;
    ui.profileTab = 'must'; ui.poolFilter = 'all'; ui.poolStage = 'all'; ui.poolSearch = ''; ui.poolSort = 'score_desc';
    ui.projectsTab = 'projects'; ui.reqFilter = 'all'; ui.projFilter = 'all';
    ui.dashTab = 'todo';
    ui.jdFilter = 'all'; ui.jdSearch = ''; ui.jdEditingId = null;
    ui.aiExpanded = null; ui.reviewFilter = 'pending'; ui.reviewTag = 'all';
    ui.talentTag = 'all'; ui.talentGroup = 'all'; ui.talentSearch = '';
    ui.importState = { pending: [], lastResult: null, processing: false };
    ui.auditReport = null;
    closeDrawer();
  }
  function resetAllData() {
    confirmDialog({
      title: '清空全部数据并重置', danger: true, confirmLabel: '确认清空',
      html: '<p>将删除云端数据表保存的<b>全部岗位画像、候选人记录（含简历原文）、复核记录与操作日志</b>，并恢复为初始默认岗位，<b>不可恢复</b>。团队成员看到的数据也会一并清空。</p><p class="confirm-sub">如果只是要开始正式招聘，可以只移除示例简历，保留当前岗位画像。</p>',
      onConfirm: function () {
        state = freshState();
        resetUiAfterDataChange();
        addLog('清空并重置', '全量数据', '恢复为初始岗位画像');
        persist();
        switchViewDirect('overview');
        toast('已清空并重置为初始状态', 'success');
      }
    });
  }

  /* ---------------- 事件处理 ---------------- */

  /* ================================================================
     v2.3.1 调整：JD 管理页改为「基于 JD 生成人才画像」入口；原「基于人才画像生成 JD」移入新建 JD 弹窗
     v2.3 新增：招聘需求附件 / JD 附件上传，解析关键词、门槛、职责与要求并回填
     v2.2 新增：简历校正 / 匹配理由 / AI 生成画像 / 面试评价与纪要分析 / 渠道分析
     ================================================================ */

  function channelOptionsHtml(selected) {
    var opts = CHANNEL_OPTIONS.slice();
    if (selected && opts.indexOf(selected) === -1) opts.push(selected);
    return opts.map(function (c) {
      return '<option value="' + esc(c) + '"' + (c === selected ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
  }

  function explainHtml(a, job, compact) {
    var ex = E.explainMatch(a, job);
    var why = ex.reasons.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
    var gap = ex.mismatches.map(function (m) { return '<li class="eg-' + esc(m.type) + '">' + esc(m.text) + '</li>'; }).join('');
    return '<div class="explain-grid' + (compact ? ' compact' : '') + '">' +
      '<div class="explain-col explain-why"><div class="explain-head"><span class="ex-dot">✓</span>匹配理由<em>' + ex.reasons.length + '</em></div><ul>' + why + '</ul></div>' +
      '<div class="explain-col explain-gap"><div class="explain-head"><span class="ex-dot">!</span>不匹配 / 待核实项<em>' + ex.mismatches.length + '</em></div><ul>' + gap + '</ul></div>' +
      '</div>';
  }

  /* ---------------- 人工校正简历解析字段 ---------------- */

  function openCorrectionModal() {
    var c = currentDrawerCandidate(); if (!c) return;
    var ex = c.analysis.extracted || {};
    var eduOpts = ['', '大专', '本科', '硕士', '博士'].map(function (x) {
      var lab = x || '未提及 / 待核实';
      return '<option value="' + esc(x) + '"' + ((ex.education ? ex.education.label : '') === x ? ' selected' : '') + '>' + lab + '</option>';
    }).join('');
    var skillStr = (ex.skills || []).map(function (s) { return s.tag; }).join('，');
    var body = '<p class="modal-lead">自动解析可能受扫描质量、版式或表述影响。修正后系统会按校正字段重新判定硬门槛、重新评分并更新匹配理由 / 不匹配项；简历原文不变，仍可复核证据。</p>' +
      '<div class="form-grid two">' +
      '<label class="field"><span>姓名</span><input class="input" id="corr-name" type="text" maxlength="30" value="' + esc(c.name || '') + '"></label>' +
      '<label class="field"><span>来源渠道</span><select class="select" id="corr-channel">' + channelOptionsHtml(c.channel || '未标记') + '</select></label>' +
      '<label class="field"><span>年龄（不参与评分）</span><input class="input" id="corr-age" type="number" min="16" max="70" value="' + (ex.age == null ? '' : esc(ex.age)) + '" placeholder="未识别可留空"></label>' +
      '<label class="field"><span>最高学历</span><select class="select" id="corr-education">' + eduOpts + '</select></label>' +
      '<label class="field"><span>工作年限（年）</span><input class="input" id="corr-years" type="number" min="0" max="45" step="0.5" value="' + (ex.years == null ? '' : esc(ex.years)) + '" placeholder="未写明可留空"></label>' +
      '<label class="field"><span>手机</span><input class="input" id="corr-phone" type="text" maxlength="20" value="' + esc(ex.phone || '') + '" placeholder="未识别可留空"></label>' +
      '<label class="field span-2"><span>邮箱</span><input class="input" id="corr-email" type="text" maxlength="80" value="' + esc(ex.email || '') + '" placeholder="未识别可留空"></label>' +
      '<label class="field span-2"><span>技能标签（逗号分隔）</span><input class="input" id="corr-skills" type="text" value="' + esc(skillStr) + '" placeholder="如：大客户销售，招投标，CRM系统"></label>' +
      '</div>' +
      '<p class="field-hint">学历 / 年限留空表示「未提及」，对应硬门槛会标为待核实；人工校正记录写入候选人信息与操作日志。</p>';
    openModal({ title: '校正候选人信息 · ' + (c.name || '未识别候选人'), size: 'lg', body: body, actions: [
      { label: '取消', kind: 'ghost' },
      { label: '保存校正并重新评分', kind: 'primary', keepOpen: true, onClick: function () { saveCorrection(c); } }
    ]});
  }
  function saveCorrection(c) {
    var edu = qs('#corr-education') ? qs('#corr-education').value : '';
    var years = qs('#corr-years') ? qs('#corr-years').value.trim() : '';
    var age = qs('#corr-age') ? qs('#corr-age').value.trim() : '';
    var phone = qs('#corr-phone') ? qs('#corr-phone').value.trim() : '';
    var email = qs('#corr-email') ? qs('#corr-email').value.trim() : '';
    var name = qs('#corr-name') ? qs('#corr-name').value.trim() : c.name;
    var channel = qs('#corr-channel') ? qs('#corr-channel').value : (c.channel || '未标记');
    var skillsRaw = qs('#corr-skills') ? qs('#corr-skills').value : '';
    if (!name) { toast('姓名不能为空', 'info'); return; }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast('邮箱格式不正确，请检查', 'info'); return; }
    if (years !== '' && (!isFinite(Number(years)) || Number(years) < 0 || Number(years) > 45)) { toast('工作年限需在 0–45 年之间', 'info'); return; }
    if (age !== '' && (!isFinite(Number(age)) || Number(age) < 16 || Number(age) > 70)) { toast('年龄需在 16–70 之间，或留空', 'info'); return; }
    c.name = name.slice(0, 30);
    c.channel = channel;
    c.corrections = {
      age: age === '' ? null : Number(age),
      years: years === '' ? null : Number(years),
      education: edu || '',
      phone: String(phone).replace(/[^\d+]/g, ''),
      email: email,
      skills: skillsRaw.split(/[,，、;；]/).map(function (x) { return x.trim(); }).filter(Boolean)
    };
    var job = jobById(c.jobId) || activeJob();
    c.analysis = E.analyzeResume(c.rawText, job, { fileName: c.fileName, corrections: c.corrections });
    c.jobUpdatedAt = job.updatedAt;
    if (c.aiScreen) {
      var tag = E.matchTag(c.analysis);
      c.aiScreen = {
        at: new Date().toISOString(), tag: tag, label: E.MATCH_TAG_LABELS[tag], score: c.analysis.score,
        conclusion: c.analysis.conclusion, checklist: E.buildChecklist(c.analysis, job),
        profileUpdatedAt: job.updatedAt, engineVersion: E.version
      };
      depositTalent(c, job);
    }
    addLog('信息校正', c.name, '渠道：' + c.channel + '；学历：' + (c.analysis.extracted.education ? c.analysis.extracted.education.label : '未提及') + '；年限：' + (c.analysis.extracted.years == null ? '未写明' : c.analysis.extracted.years + ' 年') + '；重新评分 ' + fmtNum(c.analysis.score));
    persist(); closeModal(); renderSidebar();
    if (ui.drawerId) drawerEl.innerHTML = drawerHtml(c);
    refreshUnderDrawer();
    toast('校正已保存：已重新评分与判定门槛' + (c.aiScreen ? '，并同步人才库标注' : ''), 'success');
  }

  /* ---------------- AI 辅助生成人才画像 ---------------- */

  function profileSourceText() {
    var job = activeJob();
    var jd = state.jds.filter(function (j) { return j.jobId === job.id; })[0];
    if (jd) return [jd.title || job.name, (jd.responsibilities || []).join('\n'), jd.requirements || '', jd.bonus || ''].filter(Boolean).join('\n').trim();
    var req = state.requisitions.filter(function (r) { return r.title && (r.title.indexOf(job.name) !== -1 || job.name.indexOf(r.title) !== -1); })[0];
    if (req) return [req.title, req.responsibilities || '', req.requirements || ''].filter(Boolean).join('\n').trim();
    return '';
  }
  function openAiProfileModal(sug) {
    var job = activeJob();
    var source = ui.aiProfileText || profileSourceText();
    var preview = '';
    if (sug) {
      preview = '<div class="ai-sug">' +
        '<div class="ai-sug-head"><b>建议画像：' + esc(sug.templateName) + '</b><span class="pill pill-neutral">模板 ' + esc(sug.templateTag || '') + '</span></div>' +
        '<p class="ai-sug-why">' + esc(sug.rationale) + '</p>' +
        '<div class="ai-sug-grid">' +
        '<div><span class="ai-sug-label">硬门槛</span><div class="chip-row"><span class="chip">' + (sug.gates.education ? '学历 ' + esc(sug.gates.education) + ' 及以上' : '学历不限') + '</span><span class="chip">' + (Number(sug.gates.minYears) > 0 ? '工作年限 ≥ ' + esc(Number(sug.gates.minYears)) + ' 年' : '年限不限') + '</span><span class="chip">必备技能 ≥ ' + esc(Number(sug.gates.mustMin) || 0) + ' 项</span></div></div>' +
        E.LAYERS.map(function (l) {
          var list = sug.keywords[l.id] || [];
          return '<div><span class="ai-sug-label"><i class="dot layer-' + l.id + '"></i>' + l.name + '（' + list.length + '）</span><div class="chip-row">' + list.map(function (k) { return '<span class="chip">' + esc(String(k.text).replace(/^re:/i, '正则 ')) + '</span>'; }).join('') + '</div></div>';
        }).join('') +
        '<div><span class="ai-sug-label">排除词</span><div class="chip-row">' + ((sug.exclude || []).length ? sug.exclude.map(function (x) { return '<span class="chip warn">' + esc(x) + '</span>'; }).join('') : '<span class="muted">无</span>') + '</div></div>' +
        '</div><p class="field-hint">' + esc(sug.note || '') + '</p></div>';
    }
    var body = '<p class="modal-lead">粘贴招聘需求或岗位职责（含任职要求更佳），系统按模板库与关键词词典生成人才画像建议：识别学历 / 年限门槛，选出匹配模板，并从职责中提取五层关键词、权重与排除词。当前岗位：<b>' + esc(job.name) + '</b>。</p>' +
      '<label class="field"><span>招聘需求 / 岗位职责文本</span><textarea class="textarea" id="ai-profile-text" rows="6" placeholder="例如：本科及以上，5 年以上通信行业大客户销售经验；负责运营商招投标项目与团队管理，熟悉解决方案销售与 CRM 系统……">' + esc(source) + '</textarea></label>' +
      preview +
      '<p class="field-hint">生成的是「画像草稿」，不会直接覆盖已保存画像；应用后需在画像页核对并点「保存画像」。</p>';
    var acts = [
      { label: '取消', kind: 'ghost' },
      { label: '生成画像建议', kind: 'primary', keepOpen: true, onClick: function () { runAiProfileGenerate(); } }
    ];
    if (sug) acts.push({ label: '应用到当前画像草稿', kind: 'primary', keepOpen: true, onClick: function () { applyAiProfileSuggestion(sug); } });
    openModal({ title: 'AI 生成人才画像建议', size: 'lg', body: body, actions: acts });
  }
  function runAiProfileGenerate() {
    var ta = qs('#ai-profile-text'); if (!ta) return;
    var text = String(ta.value || '').trim();
    if (text.length < 12) { toast('请至少粘贴 12 个字的需求或职责描述', 'info'); return; }
    var job = activeJob();
    var sug = E.suggestProfile(text + '\n' + job.name, D.TEMPLATES);
    if (!sug) { toast('未找到可用的画像模板', 'error'); return; }
    ui.aiProfileText = text;
    openAiProfileModal(sug);
  }
  function applyAiProfileSuggestion(sug) {
    if (!sug) return;
    var job = activeJob();
    if (!draftJob || draftJob.id !== job.id) draftJob = clone(job);
    function applyNow() {
      draftJob.gates = draftJob.gates || {};
      draftJob.gates.education = sug.gates.education || '';
      draftJob.gates.minYears = Number(sug.gates.minYears) || 0;
      draftJob.gates.mustMin = Number(sug.gates.mustMin) || 0;
      draftJob.layerWeights = clone(sug.layerWeights);
      draftJob.keywords = {};
      E.LAYER_IDS.forEach(function (id) {
        draftJob.keywords[id] = (sug.keywords[id] || []).map(function (k) { return { text: String(k.text || ''), synonyms: (k.synonyms || []).slice(), weight: Number(k.weight) || 3 }; });
      });
      draftJob.exclude = (sug.exclude || []).slice();
      closeModal();
      ui.aiProfileText = '';
      if (ui.view !== 'profile') { ui.view = 'profile'; renderSidebar(); }
      renderProfile(); updateProfileMeta();
      toast('已填入画像草稿（模板：' + sug.templateName + '），请核对后点「保存画像」生效', 'success');
    }
    if (isProfileDirty()) {
      closeModal();
      confirmDialog({
        title: '覆盖当前未保存的画像修改？', confirmLabel: '覆盖并应用', danger: false,
        html: '<p>当前画像草稿有未保存的修改，应用 AI 建议会覆盖门槛、五层关键词、权重与排除词。岗位名称、部门、职级与用人经理保持不变。</p>',
        onConfirm: applyNow
      });
    } else applyNow();
  }

  /* ---------------- 基于岗位 JD 生成人才画像 ---------------- */

  function composeJdSourceText(jd) {
    if (!jd) return '';
    var parts = [jd.title || ''];
    if (jd.dept) parts.push('所属部门：' + jd.dept);
    if (jd.level) parts.push('职级：' + jd.level);
    if (jd.location) parts.push('工作地点：' + jd.location);
    var resp = (jd.responsibilities || []).filter(Boolean);
    if (resp.length) parts.push('岗位职责：\n' + resp.join('\n'));
    if (jd.requirements) parts.push('任职要求：\n' + jd.requirements);
    if (jd.bonus) parts.push('加分项：' + jd.bonus);
    var attKw = attachKwList(jd.attachment);
    if (attKw.length) parts.push('关键词：' + attKw.join('、'));
    return parts.join('\n').trim();
  }
  function openJdProfileModal(opts) {
    opts = opts || {};
    var jds = state.jds.slice().sort(function (a, b) { return new Date(b.updatedAt) - new Date(a.updatedAt); });
    if (opts.reset || !jdpState) {
      var src = opts.jdId ? jdById(opts.jdId) : null;
      if (!src) {
        var aj = activeJob();
        src = jds.filter(function (j) { return aj && j.jobId === aj.id; })[0] || jds[0] || null;
      }
      jdpState = {
        jdId: src ? src.id : '',
        text: src ? composeJdSourceText(src) : '',
        sug: null, target: '',
        meta: src ? { title: src.title || '', dept: src.dept || '', level: src.level || '' } : null,
        fileNote: '', error: '', parsing: false
      };
    }
    var st = jdpState;
    var srcJd = st.jdId ? jdById(st.jdId) : null;
    var jdOpts = '<option value="">不使用已有 JD（使用下方上传 / 粘贴内容）</option>' + jds.map(function (j) {
      return '<option value="' + esc(j.id) + '"' + (j.id === st.jdId ? ' selected' : '') + '>' + esc(j.code + ' · ' + j.title + '（' + (JD_STATUS[j.status] || j.status) + '）') + '</option>';
    }).join('');
    var statusLine = '';
    if (st.parsing) statusLine = '<div class="attach-status parsing"><span class="attach-spin"></span>正在读取 JD 附件并准备文本，请稍候…（PDF / DOCX / 图片首次需联网）</div>';
    else if (st.error) statusLine = '<div class="attach-status error">' + esc(st.error) + '</div>';
    else if (st.fileNote) statusLine = '<div class="attach-applied">已读取附件：' + esc(st.fileNote) + '</div>';
    var preview = '';
    if (st.sug) {
      var sug = st.sug;
      var pname = (st.meta && st.meta.title) || sug.templateName;
      preview = '<div class="ai-sug" id="jdp-sug">' +
        '<div class="ai-sug-head"><b>建议画像：' + esc(pname) + '</b><span class="pill pill-neutral">参考模板 ' + esc(sug.templateName) + (sug.templateTag ? ' · ' + esc(sug.templateTag) : '') + '</span></div>' +
        '<p class="ai-sug-why">' + esc(sug.rationale) + '</p>' +
        '<div class="ai-sug-grid">' +
        '<div><span class="ai-sug-label">硬门槛</span><div class="chip-row"><span class="chip">' + (sug.gates.education ? '学历 ' + esc(sug.gates.education) + ' 及以上' : '学历不限') + '</span><span class="chip">' + (Number(sug.gates.minYears) > 0 ? '工作年限 ≥ ' + esc(Number(sug.gates.minYears)) + ' 年' : '年限不限') + '</span><span class="chip">必备技能 ≥ ' + esc(Number(sug.gates.mustMin) || 0) + ' 项</span></div></div>' +
        E.LAYERS.map(function (l) {
          var list = sug.keywords[l.id] || [];
          return '<div><span class="ai-sug-label"><i class="dot layer-' + l.id + '"></i>' + l.name + '（' + list.length + '）</span><div class="chip-row">' + list.map(function (k) { return '<span class="chip">' + esc(String(k.text).replace(/^re:/i, '正则 ')) + '</span>'; }).join('') + '</div></div>';
        }).join('') +
        '<div><span class="ai-sug-label">排除词</span><div class="chip-row">' + ((sug.exclude || []).length ? sug.exclude.map(function (x) { return '<span class="chip warn">' + esc(x) + '</span>'; }).join('') : '<span class="muted">无</span>') + '</div></div>' +
        '</div><p class="field-hint">' + esc(sug.note || '') + '</p></div>';
      var defTarget = 'new';
      if (srcJd && srcJd.jobId && jobById(srcJd.jobId)) defTarget = srcJd.jobId;
      if (st.target && (st.target === 'new' || jobById(st.target))) defTarget = st.target;
      st.target = defTarget;
      var targetOpts = '<option value="new"' + (defTarget === 'new' ? ' selected' : '') + '>新建岗位画像「' + esc(pname) + '」</option>' + state.jobs.map(function (j) {
        return '<option value="' + esc(j.id) + '"' + (defTarget === j.id ? ' selected' : '') + '>' + esc('更新已有画像：' + j.name + (j.id === state.activeJobId ? '（当前）' : '')) + '</option>';
      }).join('');
      preview += '<label class="field jdp-target-field"><span>写入哪个人才画像</span><select class="select" id="jdp-target">' + targetOpts + '</select></label>' +
        '<p class="field-hint">「新建」会按 JD 标题与部门创建新的岗位画像并切换过去；「更新已有」会覆盖该画像的门槛、五层关键词、权重与排除词（保留名称、部门、职级与用人经理）。写入后可在人才画像页继续核对调整。</p>';
    }
    var body = '<div id="jd-profile-modal">' +
      '<p class="modal-lead">选择一份已有 JD，或上传 / 粘贴 JD 内容，系统按模板库、技能词典与门槛规则生成对应的人才画像建议（硬门槛、五层关键词与权重、排除词），确认后写入岗位画像。</p>' +
      '<div class="form-grid two jdp-source">' +
      '<label class="field"><span>选择已有 JD（可选）</span><select class="select" id="jdp-jd">' + jdOpts + '</select></label>' +
      '<div class="field"><span>或上传 JD 附件</span><div class="jdp-upload"><input type="file" id="jdp-file-input" accept=".txt,.md,.pdf,.docx,.png,.jpg,.jpeg,.webp,.bmp,.gif,text/plain,application/pdf,image/*" hidden><button type="button" class="btn btn-soft btn-sm" data-jdp-op="pick">选择 JD 附件</button><small class="field-hint inline">TXT / MD / PDF / DOCX / 图片，≤5MB</small></div></div>' +
      '</div>' + statusLine +
      '<label class="field"><span>岗位 JD 文本（来自所选 JD，可补充或直接粘贴）</span><textarea class="textarea" id="jdp-text" rows="7" placeholder="粘贴岗位 JD，包含岗位职责与任职要求更佳……">' + esc(st.text || '') + '</textarea></label>' +
      preview +
      '<p class="field-hint">以上为本地规则解析与模板匹配，不是大模型生成；写入后请到人才画像页逐项核对。</p>' +
      '</div>';
    var acts = [{ label: '取消', kind: 'ghost' }, { label: st.sug ? '重新生成建议' : '生成画像建议', kind: st.sug ? 'ghost' : 'primary', keepOpen: true, onClick: function () { runJdToProfile(); } }];
    if (st.sug) acts.push({ label: '写入并查看画像', kind: 'primary', keepOpen: true, onClick: function () { applyJdToProfile(); } });
    openModal({ title: '基于岗位 JD 生成人才画像', size: 'lg', body: body, actions: acts });
  }
  function runJdToProfile() {
    var st = jdpState; if (!st) return;
    var ta = qs('#jdp-text'); if (ta) st.text = String(ta.value || '');
    var tsel = qs('#jdp-target'); if (tsel) st.target = tsel.value;
    var text = String(st.text || '').trim();
    if (text.length < 12) { toast('请先选择一份 JD、上传 JD 附件，或粘贴至少 12 个字的 JD 内容', 'info'); return; }
    var sug = E.suggestProfile(text, D.TEMPLATES);
    if (!sug) { toast('未找到可用的画像模板', 'error'); return; }
    var srcJd = st.jdId ? jdById(st.jdId) : null;
    var info = srcJd ? { title: srcJd.title, dept: srcJd.dept, level: srcJd.level } : null;
    if (!info) { try { info = E.extractAttachmentInfo(text, D.TEMPLATES) || {}; } catch (e) { info = {}; } }
    var title = String(info.title || '').trim() || sug.templateName || '新岗位';
    st.sug = sug;
    st.error = '';
    st.meta = { title: title, dept: String(info.dept || '').trim(), level: String(info.level || '').trim() };
    if (srcJd && srcJd.jobId && jobById(srcJd.jobId)) st.target = srcJd.jobId; else st.target = 'new';
    openJdProfileModal();
  }
  function applyJdToProfile() {
    var st = jdpState; if (!st || !st.sug) return;
    var tsel = qs('#jdp-target'); var targetId = tsel ? tsel.value : 'new';
    var sug = st.sug, meta = st.meta || {};
    var srcJd = st.jdId ? jdById(st.jdId) : null;
    var now = new Date().toISOString();
    function buildKeywords() {
      var out = {};
      E.LAYER_IDS.forEach(function (id) {
        out[id] = ((sug.keywords && sug.keywords[id]) || []).map(function (k) {
          return { text: String(k.text || ''), synonyms: (k.synonyms || []).slice(), weight: Number(k.weight) || 3 };
        }).filter(function (k) { return k.text; });
      });
      return out;
    }
    function applyToJob(job) {
      job.gates = clone(sug.gates);
      job.layerWeights = clone(sug.layerWeights);
      job.keywords = buildKeywords();
      job.exclude = (sug.exclude || []).slice();
      job.updatedAt = now;
      if (srcJd) { srcJd.jobId = job.id; srcJd.updatedAt = now; }
    }
    function goProfile(job) {
      persist(); closeModal(); jdpState = null;
      if (state.activeJobId !== job.id) switchJob(job.id); else draftJob = null;
      switchViewDirect('profile');
      toast('已基于岗位 JD 生成人才画像「' + job.name + '」，请核对后按需调整', 'success');
    }
    if (targetId === 'new') {
      var tpl = D.TEMPLATES.filter(function (t) { return t.id === sug.templateId; })[0] || D.TEMPLATES[0];
      var names = state.jobs.map(function (j) { return j.name; });
      var job = jobFromTemplate(tpl, names, now);
      job.name = uniqueJobName(meta.title || sug.templateName || tpl.name || '新岗位', names);
      job.dept = meta.dept || (tpl.job && tpl.job.dept) || '';
      job.level = meta.level || (tpl.job && tpl.job.level) || '';
      job.manager = '';
      job.templateId = tpl.id;
      applyToJob(job);
      state.jobs.push(job);
      addLog('基于 JD 生成人才画像', job.name, '来源：' + (srcJd ? srcJd.code + ' ' + srcJd.title : 'JD 文本 / 附件') + '；参考模板 ' + sug.templateName + '；关键词 ' + countKeywords(job) + ' 个');
      goProfile(job);
      return;
    }
    var existing = jobById(targetId);
    if (!existing) { toast('未找到要更新的岗位画像', 'error'); return; }
    closeModal();
    confirmDialog({
      title: '更新已有岗位画像？', confirmLabel: '覆盖并生成',
      html: '<p>将用基于 JD 生成的建议覆盖画像「<b>' + esc(existing.name) + '</b>」的硬门槛、五层关键词、权重与排除词；名称、部门、职级与用人经理保持不变。已筛选候选人的结论需要重新评分或重新盘点。</p>',
      onConfirm: function () {
        applyToJob(existing);
        addLog('基于 JD 更新人才画像', existing.name, '来源：' + (srcJd ? srcJd.code + ' ' + srcJd.title : 'JD 文本 / 附件') + '；参考模板 ' + sug.templateName + '；关键词 ' + countKeywords(existing) + ' 个');
        goProfile(existing);
      }
    });
  }
  function handleJdProfileFile(file) {
    if (!file || !jdpState) return;
    if (jdpState.parsing) { toast('正在读取附件，请稍候', 'info'); return; }
    jdpState.parsing = true; jdpState.error = ''; jdpState.fileNote = ''; jdpState.sug = null;
    openJdProfileModal();
    (async function () {
      try {
        var text = await parseUploadedFile(file);
        if (!jdpState) return;
        jdpState.parsing = false;
        jdpState.jdId = '';
        jdpState.text = text;
        jdpState.sug = null; jdpState.target = '';
        jdpState.fileNote = file.name + ' · ' + text.length + ' 字';
        var info = {};
        try { info = E.extractAttachmentInfo(text, D.TEMPLATES) || {}; } catch (e) { info = {}; }
        jdpState.meta = { title: info.title || '', dept: info.dept || '', level: info.level || '' };
        if (qs('#jd-profile-modal')) openJdProfileModal();
        toast('JD 附件已读取为文本，可点「生成画像建议」', 'success');
      } catch (err) {
        if (!jdpState) return;
        jdpState.parsing = false;
        jdpState.error = (err && err.message) || 'JD 附件解析失败';
        if (qs('#jd-profile-modal')) openJdProfileModal();
        toast('JD 附件解析失败：' + jdpState.error, 'error');
      }
    })();
  }
  function fillJdFromProfile() {
    var content = jdContentFromProfile(activeJob());
    function setVal(id, val) { var el = qs('#' + id); if (el && val != null) el.value = val; }
    setVal('jd-title', content.title || '');
    setVal('jd-dept', content.dept || '');
    setVal('jd-level', content.level || '');
    if (content.location) setVal('jd-location', content.location);
    setVal('jd-resp', (content.responsibilities || []).join('\n'));
    setVal('jd-req', content.requirements || '');
    setVal('jd-bonus', content.bonus || '');
    var sel = qs('#jd-profile'); if (sel && content.jobId) sel.value = content.jobId;
    toast('已按当前人才画像「' + activeJob().name + '」填入 JD 草稿，可修改后保存', 'success');
  }

  /* ---------------- 面试评价表 ---------------- */

  function interviewFormById(id) { return (state.interviewForms || []).filter(function (f) { return f.id === id; })[0] || null; }
  function interviewNoteById(id) { return (state.interviewNotes || []).filter(function (n) { return n.id === id; })[0] || null; }
  function interviewStatusMeta(st) {
    if (st === 'reviewed') return { cls: 'pill-review', label: 'HR 已复核 · 待推部门' };
    if (st === 'pushed') return { cls: 'pill-pass', label: '已推送部门' };
    return { cls: 'pill-neutral', label: '草稿 · 待 HR 复核优化' };
  }
  function formScore(form) {
    var totalItems = 0, scoredItems = 0, wSum = 0, wScore = 0;
    (form.sections || []).forEach(function (sec) {
      var w = Number(sec.weight) || 0, vals = [];
      (sec.items || []).forEach(function (it) {
        totalItems++;
        if (it.score != null && it.score !== '' && isFinite(Number(it.score))) { scoredItems++; vals.push(Number(it.score)); }
      });
      if (w > 0 && vals.length) {
        var avg = vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
        wSum += w; wScore += w * avg;
      }
    });
    var avg5 = wSum ? wScore / wSum : null;
    return { avg: avg5 == null ? null : round1(avg5), total: avg5 == null ? null : Math.round(avg5 / 5 * 1000) / 10, totalItems: totalItems, scoredItems: scoredItems, unscored: totalItems - scoredItems };
  }
  function renderInterview() {
    if (ui.formId) {
      var f = interviewFormById(ui.formId);
      if (f) { renderInterviewForm(f); return; }
      ui.formId = null;
    }
    renderInterviewHome();
  }
  function renderInterviewHome() {
    var forms = state.interviewForms || [], notes = state.interviewNotes || [];
    var tabs = '<div class="seg-tabs if-tabs" id="interview-tabs">' +
      '<button type="button" class="seg-tab' + (ui.interviewTab === 'forms' ? ' active' : '') + '" data-interview-tab="forms">结构化面试评价表<em>' + forms.length + '</em></button>' +
      '<button type="button" class="seg-tab' + (ui.interviewTab === 'notes' ? ' active' : '') + '" data-interview-tab="notes">面试纪要分析<em>' + notes.length + '</em></button>' +
      '<span class="seg-hint">AI 生成初稿 → HR 复核优化 → 推送部门（保存到云端，可复制文本）</span></div>';
    var body = ui.interviewTab === 'notes' ? interviewNotesHtml() : interviewFormsHtml();
    viewEl.innerHTML = pageHead('07 / 面试评价', '面试评价与纪要分析', '用同一份人才画像驱动面试：AI 按门槛与五层关键词生成结构化评价表初稿，HR 复核优化后推送部门；粘贴面试纪要即可生成初步分析、疑点与追问建议。所有生成均为本地规则，不是大模型，也不会自动发送。', '<button type="button" class="btn btn-primary" data-action="if-new">+ AI 生成评价表</button>') + tabs + body;
  }
  function interviewFormsHtml() {
    var forms = state.interviewForms || [];
    var intro = '<section class="card"><div class="card-head"><div><h3>流程：AI 生成 → HR 复核优化 → 推部门</h3><p>评价表按「硬门槛 + 五层关键词 + 综合素质」生成：每项可打 1–5 分并填写记录；HR 可修改考察项、调整权重、补充复核意见，标记复核后再推送用人部门。</p></div></div>' +
      '<div class="if-steps">' +
      '<div class="if-step"><span>1</span><div><b>AI 生成初稿</b><small>按当前人才画像的门槛与关键词生成考察项</small></div></div>' +
      '<div class="if-step"><span>2</span><div><b>HR 复核优化</b><small>修改考察项 / 权重，逐项打分并填写复核意见</small></div></div>' +
      '<div class="if-step"><span>3</span><div><b>推送部门</b><small>标记已推部门，可复制完整评价表文本给用人经理</small></div></div>' +
      '</div></section>';
    if (!forms.length) {
      return intro + '<section class="card"><div class="big-empty"><div class="big-empty-ico">' + ICONS.interview + '</div><b>还没有面试评价表</b><span>选择岗位与候选人，AI 会按人才画像生成结构化评价表初稿，再交由 HR 复核优化并推送部门。</span><div class="big-empty-actions"><button type="button" class="btn btn-primary" data-action="if-new">+ AI 生成评价表</button></div></div></section>';
    }
    return intro + '<div class="if-list">' + forms.map(function (f) {
      var sc = formScore(f), st = interviewStatusMeta(f.status);
      return '<article class="card if-card" data-form-id="' + esc(f.id) + '">' +
        '<div class="if-card-top"><div class="if-card-main"><b>' + esc(f.title) + '</b><small>' + esc([f.candidateName || '未关联候选人', f.round, '创建于 ' + fmtDateTime(f.createdAt)].join(' · ')) + '</small></div><span class="pill ' + st.cls + '">' + st.label + '</span></div>' +
        '<div class="if-card-meta"><span>考察项 ' + sc.totalItems + ' 项</span><span>已评分 ' + sc.scoredItems + '/' + sc.totalItems + '</span>' + (sc.total != null ? '<span>综合得分 <b>' + fmtNum(sc.total) + '</b> / 100</span>' : '<span>尚未评分</span>') + (f.pushedAt ? '<span>推送于 ' + fmtShort(f.pushedAt) + '</span>' : '') + '</div>' +
        '<div class="if-card-acts"><button type="button" class="btn btn-soft btn-sm" data-action="if-open" data-id="' + esc(f.id) + '">打开评价表</button><button type="button" class="btn btn-ghost btn-sm" data-action="if-copy" data-id="' + esc(f.id) + '">复制文本</button><button type="button" class="btn btn-ghost btn-sm danger-text" data-action="if-del" data-id="' + esc(f.id) + '">删除</button></div>' +
        '</article>';
    }).join('') + '</div>' +
      '<p class="field-hint list-foot">评价表保存在云端数据表，团队成员共享；推送部门是状态标记，不会自动发送消息，请用「复制文本」发给用人经理或粘贴到飞书 / 腾讯文档。</p>';
  }
  function renderInterviewForm(form) {
    var sc = formScore(form), st = interviewStatusMeta(form.status);
    var cand = form.candidateId ? candidateById(form.candidateId) : null;
    var meta = '<section class="card if-head-card"><div class="if-head-top"><div><div class="eyebrow">结构化面试评价表</div><h2 class="if-title">' + esc(form.title) + '</h2><p class="if-meta">' + esc([form.candidateName || '未关联候选人', '面试轮次：' + form.round, '岗位：' + form.jobName, '创建：' + fmtDateTime(form.createdAt)].join(' · ')) + '</p></div>' +
      '<div class="if-head-side"><span class="pill ' + st.cls + '">' + st.label + '</span><div class="if-total"><b>' + (sc.total == null ? '—' : fmtNum(sc.total)) + '</b><small>综合得分 / 100</small></div></div></div>' +
      '<div class="if-progress"><span>已评分 ' + sc.scoredItems + ' / ' + sc.totalItems + ' 项</span>' + (form.hrReviewedAt ? '<span>HR 复核于 ' + fmtDateTime(form.hrReviewedAt) + '</span>' : '') + (form.pushedAt ? '<span>推送部门于 ' + fmtDateTime(form.pushedAt) + '</span>' : '') + (sc.avg != null ? '<span>加权均分 ' + fmtNum(sc.avg) + ' / 5</span>' : '') + '</div>' +
      (cand ? '<div class="if-cand">候选人档案：<button type="button" class="link-btn" data-view-candidate="' + esc(cand.id) + '">查看 ' + esc(cand.name) + ' 的简历证据</button></div>' : '') +
      '</section>';
    var secHtml = form.sections.map(function (sec, si) {
      var items = sec.items.map(function (it, ii) {
        var opts = '<option value="">未评分</option>' + [[1, '1 分 · 明显不足'], [2, '2 分 · 待提升'], [3, '3 分 · 符合要求'], [4, '4 分 · 表现良好'], [5, '5 分 · 表现突出']].map(function (o) {
          return '<option value="' + o[0] + '"' + (Number(it.score) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('');
        return '<div class="if-item" data-item-id="' + esc(it.id) + '">' +
          '<div class="if-item-no">' + (ii + 1) + '</div>' +
          '<div class="if-item-main">' +
          '<input class="input if-item-text" type="text" data-if-field="text" value="' + esc(it.text) + '" aria-label="考察项">' +
          '<input class="input if-item-hint" type="text" data-if-field="hint" value="' + esc(it.hint || '') + '" placeholder="评分参考 / 追问提示" aria-label="评分提示">' +
          '<input class="input if-item-note" type="text" data-if-field="note" value="' + esc(it.note || '') + '" placeholder="面试记录 / 候选人回答要点（选填）" aria-label="面试记录">' +
          '</div>' +
          '<div class="if-item-side"><select class="select if-score" data-if-field="score" aria-label="评分">' + opts + '</select><button type="button" class="icon-btn danger" data-action="if-del-item" data-sec="' + si + '" data-item="' + esc(it.id) + '" title="删除考察项">×</button></div>' +
          '</div>';
      }).join('');
      return '<section class="card if-section" data-sec-index="' + si + '">' +
        '<div class="if-sec-head"><input class="input if-sec-title" type="text" data-if-sec="title" value="' + esc(sec.title) + '" aria-label="模块标题"><label class="if-sec-weight"><span>权重</span><input class="input" type="number" min="0" max="100" step="1" data-if-sec="weight" value="' + esc(sec.weight) + '"><span>%</span></label></div>' +
        '<div class="if-items">' + items + '</div>' +
        '<div class="if-sec-foot"><button type="button" class="btn btn-ghost btn-sm" data-action="if-add-item" data-sec="' + si + '">+ 添加考察项</button><span class="field-hint">' + (Number(sec.weight) > 0 ? '计入综合得分（权重 ' + esc(sec.weight) + '%）' : '参考项，不计分') + '</span></div>' +
        '</section>';
    }).join('');
    var review = '<section class="card if-review-card"><div class="card-head"><div><h3>HR 复核与优化</h3><p>复核考察项是否贴合岗位、权重是否合理，并填写复核意见。全部考察项评分后才能标记「HR 已复核」，再推送用人部门。</p></div><span class="pill ' + st.cls + '">' + st.label + '</span></div>' +
      '<label class="field"><span>HR 复核意见 / 优化说明（选填）</span><textarea class="textarea" id="if-review-note" rows="3" placeholder="例如：已将「团队管理」权重上调；建议重点追问运营商集采经验；候选人到岗时间待确认……">' + esc(form.reviewNote || '') + '</textarea></label>' +
      '<div class="if-actions"><button type="button" class="btn btn-ghost" data-action="if-back">← 返回列表</button><button type="button" class="btn btn-soft" data-action="if-copy" data-id="' + esc(form.id) + '">复制评价表文本</button><button type="button" class="btn btn-primary" data-action="if-save" data-id="' + esc(form.id) + '">保存修改</button><button type="button" class="btn btn-amber" data-action="if-review" data-id="' + esc(form.id) + '">标记 HR 已复核</button><button type="button" class="btn btn-primary" data-action="if-push" data-id="' + esc(form.id) + '">推送部门</button></div>' +
      '</section>';
    viewEl.innerHTML = pageHead('07 / 面试评价', '结构化面试评价表', 'AI 按人才画像生成初稿；HR 可修改考察项、权重并打分，复核后推送用人部门。', '<button type="button" class="btn btn-ghost" data-action="if-back">← 返回面试评价列表</button>') + meta + secHtml + review;
  }
  function syncInterviewFormFromDom(form) {
    if (!form) return;
    qsa('.if-section', viewEl).forEach(function (secEl) {
      var si = Number(secEl.dataset.secIndex), sec = form.sections[si]; if (!sec) return;
      var title = qs('[data-if-sec="title"]', secEl), weight = qs('[data-if-sec="weight"]', secEl);
      if (title) sec.title = title.value.trim() || sec.title;
      if (weight) sec.weight = weight.value === '' ? 0 : Number(weight.value);
      qsa('.if-item', secEl).forEach(function (itEl) {
        var it = (sec.items || []).filter(function (x) { return x.id === itEl.dataset.itemId; })[0]; if (!it) return;
        var txt = qs('[data-if-field="text"]', itEl), hint = qs('[data-if-field="hint"]', itEl), note = qs('[data-if-field="note"]', itEl), score = qs('[data-if-field="score"]', itEl);
        if (txt) it.text = txt.value.trim() || it.text;
        if (hint) it.hint = hint.value.trim();
        if (note) it.note = note.value.trim();
        if (score) it.score = score.value === '' ? null : Number(score.value);
      });
    });
    var rn = qs('#if-review-note'); if (rn) form.reviewNote = rn.value.trim();
  }
  function openInterviewFormModal() {
    var jobOpts = state.jobs.map(function (j) { return '<option value="' + esc(j.id) + '"' + (j.id === state.activeJobId ? ' selected' : '') + '>' + esc(j.name) + '</option>'; }).join('');
    var candOpts = '<option value="">不关联候选人</option>' + state.candidates.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name + ' · ' + (c.jobName || '')) + '</option>'; }).join('');
    var roundOpts = INTERVIEW_ROUNDS.map(function (r) { return '<option value="' + r + '">' + r + '</option>'; }).join('');
    var body = '<p class="modal-lead">选择岗位与候选人后，系统按该岗位人才画像（硬门槛 + 五层关键词 + 综合素质）生成结构化面试评价表初稿，HR 可在详情页修改、打分并复核后推送部门。</p>' +
      '<div class="form-grid two">' +
      '<label class="field"><span>岗位画像</span><select class="select" id="if-job">' + jobOpts + '</select></label>' +
      '<label class="field"><span>面试轮次</span><select class="select" id="if-round">' + roundOpts + '</select></label>' +
      '<label class="field span-2"><span>候选人（选填）</span><select class="select" id="if-cand">' + candOpts + '</select></label>' +
      '<label class="field span-2"><span>补充考察重点（选填）</span><textarea class="textarea" id="if-focus" rows="2" placeholder="例如：重点核实运营商集采经验与团队管理规模"></textarea></label>' +
      '</div>';
    openModal({ title: 'AI 生成结构化面试评价表', size: 'lg', body: body, actions: [
      { label: '取消', kind: 'ghost' },
      { label: '生成评价表', kind: 'primary', keepOpen: true, onClick: function () { createInterviewFormFromModal(); } }
    ]});
  }
  function createInterviewFormFromModal() {
    var jobId = qs('#if-job') ? qs('#if-job').value : state.activeJobId;
    var candId = qs('#if-cand') ? qs('#if-cand').value : '';
    var round = qs('#if-round') ? qs('#if-round').value : '初试';
    var focus = qs('#if-focus') ? qs('#if-focus').value.trim() : '';
    var cand = candId ? candidateById(candId) : null;
    var job = (cand && jobById(cand.jobId)) || jobById(jobId) || activeJob();
    var form = E.buildInterviewForm(job, cand, { round: round, focus: focus });
    form.id = uid('form');
    state.interviewForms = state.interviewForms || [];
    state.interviewForms.unshift(form);
    var n = form.sections.reduce(function (sum, s) { return sum + s.items.length; }, 0);
    addLog('生成面试评价表', (cand ? cand.name : job.name) + ' · ' + round, '按岗位画像生成 ' + form.sections.length + ' 个模块、' + n + ' 个考察项，状态：草稿待 HR 复核');
    persist(); closeModal(); renderSidebar();
    ui.view = 'interview'; ui.interviewTab = 'forms'; ui.formId = form.id;
    renderSidebar(); renderCurrent();
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
    toast('已生成面试评价表初稿，请 HR 复核优化并打分', 'success');
  }
  function formToText(form) {
    var sc = formScore(form), st = interviewStatusMeta(form.status), lines = [];
    lines.push('【结构化面试评价表】' + form.title);
    lines.push('候选人：' + (form.candidateName || '未关联') + ' ｜ 岗位：' + form.jobName + ' ｜ 轮次：' + form.round + ' ｜ 状态：' + st.label);
    (form.sections || []).forEach(function (sec) {
      lines.push('');
      lines.push('■ ' + sec.title + '（权重 ' + (Number(sec.weight) || 0) + '%）');
      (sec.items || []).forEach(function (it, i) {
        lines.push((i + 1) + '. ' + it.text + ' → ' + (it.score == null ? '未评分' : it.score + ' 分') + (it.note ? '｜记录：' + it.note : ''));
      });
    });
    lines.push('');
    lines.push('综合得分：' + (sc.total == null ? '未评分' : fmtNum(sc.total) + ' / 100（加权均分 ' + fmtNum(sc.avg) + '/5）') + '；已评分 ' + sc.scoredItems + '/' + sc.totalItems + ' 项');
    if (form.reviewNote) lines.push('HR 复核意见：' + form.reviewNote);
    lines.push('HR 复核时间：' + (form.hrReviewedAt ? fmtDateTime(form.hrReviewedAt) : '未复核') + ' ｜ 推送部门时间：' + (form.pushedAt ? fmtDateTime(form.pushedAt) : '未推送'));
    lines.push('（由初筛台本地生成，面试评价仅供参考，请结合面试官判断）');
    return lines.join('\n');
  }

  /* ---------------- 面试纪要分析 ---------------- */

  function interviewNotesHtml() {
    var notes = state.interviewNotes || [];
    var candOpts = '<option value="">不关联候选人（按当前岗位画像）</option>' + state.candidates.map(function (c) {
      return '<option value="' + esc(c.id) + '"' + (ui.noteCandId === c.id ? ' selected' : '') + '>' + esc(c.name + ' · ' + (c.jobName || '')) + '</option>';
    }).join('');
    var scopeName = ui.noteCandId && candidateById(ui.noteCandId) ? '候选人所在岗位：' + (candidateById(ui.noteCandId).jobName || '') : '当前岗位：' + activeJob().name;
    var inputCard = '<section class="card"><div class="card-head"><div><h3>粘贴面试纪要 → 初步分析</h3><p>把面试官记录、电话沟通纪要或逐字稿要点粘贴到下方，系统对照岗位画像提取亮点、疑点、命中关键词、缺失必备项与建议追问，并给出初步判断（供 HR 复核，不替代人工判断）。</p></div></div>' +
      '<div class="form-grid two">' +
      '<label class="field"><span>关联候选人（选填，用于对接其岗位画像）</span><select class="select" id="note-cand">' + candOpts + '</select></label>' +
      '<div class="field"><span>当前分析口径</span><div class="note-scope">' + esc(scopeName) + '</div></div>' +
      '</div>' +
      '<label class="field"><span>面试纪要正文</span><textarea class="textarea" id="note-text" rows="7" placeholder="例如：候选人沟通表达清晰，大客户销售经验扎实，成功主导运营商招投标项目；但团队管理经验较少，对物联网业务了解一般，薪资预期偏高，有些犹豫……">' + esc(ui.noteDraft || '') + '</textarea></label>' +
      '<div class="if-actions"><span class="field-hint">至少 20 个字；内容保存到云端数据表。</span><button type="button" class="btn btn-primary" data-action="if-analyze-note">AI 初步分析</button></div>' +
      '</section>';
    var listHtml;
    if (!notes.length) {
      listHtml = '<section class="card">' + emptyNote('还没有面试纪要分析记录', '粘贴一段面试纪要并点击「AI 初步分析」，分析结果会保存在这里，方便与候选人档案、评价表对照复核。') + '</section>';
    } else {
      listHtml = '<div class="note-list">' + notes.map(function (n) { return noteCardHtml(n); }).join('') + '</div>' +
        '<p class="field-hint list-foot">分析结果基于关键词与表述线索，不等于面试结论；请结合原始纪要与面试官判断复核。</p>';
    }
    return inputCard + listHtml;
  }
  function noteCardHtml(n) {
    var a = n.analysis || {};
    var recCls = a.recommendation === 'advance' ? 'pill-pass' : a.recommendation === 'no' ? 'pill-reject' : 'pill-review';
    function points(arr) {
      return arr && arr.length ? '<ul class="note-points">' + arr.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '<p class="muted-note">无</p>';
    }
    return '<section class="card note-card" data-note-id="' + esc(n.id) + '">' +
      '<div class="note-head"><div><b>' + esc(n.candidateName || '未关联候选人') + ' · 面试纪要初步分析</b><small>' + esc((n.jobName || '') + ' · ' + fmtDateTime(n.at)) + '</small></div><span class="pill ' + recCls + '">' + esc(a.recommendationLabel || '待定') + '</span></div>' +
      '<p class="note-summary">' + esc(a.summary || '') + '</p>' +
      '<div class="note-grid">' +
      '<div class="note-block note-good"><h5>亮点 / 正向证据<em>' + ((a.strengths || []).length) + '</em></h5>' + points(a.strengths) + '</div>' +
      '<div class="note-block note-risk"><h5>疑点 / 风险<em>' + ((a.concerns || []).length) + '</em></h5>' + points(a.concerns) + '</div>' +
      '<div class="note-block"><h5>画像关键词命中<em>' + ((a.matched || []).length) + '/' + (a.keywordTotal || 0) + '</em></h5>' +
      ((a.matched || []).length ? '<div class="chip-row">' + a.matched.map(function (m) { return '<span class="chip">' + esc(m.layer + ' · ' + m.text) + '</span>'; }).join('') + '</div>' : '<p class="muted-note">纪要中未提及画像关键词</p>') +
      ((a.missingMust || []).length ? '<p class="note-miss"><b>必备项未提及：</b>' + esc(a.missingMust.join('、')) + '</p>' : '') + '</div>' +
      '<div class="note-block"><h5>建议追问<em>' + ((a.followUps || []).length) + '</em></h5>' + points(a.followUps) + '</div>' +
      '</div>' +
      '<p class="note-disclaimer">' + esc(a.disclaimer || '') + '</p>' +
      '<div class="note-acts"><button type="button" class="btn btn-ghost btn-sm" data-action="if-copy-note" data-id="' + esc(n.id) + '">复制分析</button><button type="button" class="btn btn-ghost btn-sm danger-text" data-action="if-del-note" data-id="' + esc(n.id) + '">删除记录</button></div>' +
      '</section>';
  }
  function analyzeNoteFromUi() {
    var ta = qs('#note-text'); var text = ta ? String(ta.value || '').trim() : '';
    if (text.length < 20) { toast('请粘贴至少 20 个字的面试纪要继续分析', 'info'); return; }
    var candId = qs('#note-cand') ? qs('#note-cand').value : '';
    var cand = candId ? candidateById(candId) : null;
    var job = (cand && jobById(cand.jobId)) || activeJob();
    var analysis = E.analyzeInterviewNotes(text, job);
    var note = { id: uid('note'), candidateId: cand ? cand.id : '', candidateName: cand ? cand.name : '', jobId: job.id, jobName: job.name, at: new Date().toISOString(), content: text, analysis: analysis };
    state.interviewNotes = state.interviewNotes || [];
    state.interviewNotes.unshift(note);
    ui.noteDraft = '';
    addLog('面试纪要分析', (cand ? cand.name : '未关联候选人') + ' · ' + job.name, '初步判断：' + analysis.recommendationLabel + '；亮点 ' + analysis.strengths.length + ' 条 / 疑点 ' + analysis.concerns.length + ' 条');
    persist(); renderSidebar(); renderInterviewHome();
    toast('初步分析完成：' + analysis.recommendationLabel, 'success');
  }
  function noteToText(n) {
    var a = n.analysis || {}, lines = [];
    lines.push('【面试纪要初步分析】' + (n.candidateName || '未关联候选人') + ' · ' + n.jobName);
    lines.push('时间：' + fmtDateTime(n.at) + ' ｜ 初步判断：' + (a.recommendationLabel || '待定'));
    lines.push(a.summary || '');
    lines.push(''); lines.push('亮点 / 正向证据：'); (a.strengths || []).forEach(function (x) { lines.push('- ' + x); });
    lines.push(''); lines.push('疑点 / 风险：'); (a.concerns || []).forEach(function (x) { lines.push('- ' + x); });
    lines.push(''); lines.push('画像关键词命中（' + (a.matched || []).length + '/' + (a.keywordTotal || 0) + '）：' + ((a.matched || []).map(function (m) { return m.layer + '·' + m.text; }).join('、') || '无'));
    lines.push('必备项未提及：' + ((a.missingMust || []).join('、') || '无'));
    lines.push(''); lines.push('建议追问：'); (a.followUps || []).forEach(function (x) { lines.push('- ' + x); });
    lines.push(''); lines.push('（' + (a.disclaimer || '') + '）');
    return lines.join('\n');
  }

  /* ---------------- 渠道效果分析 ---------------- */

  function collectChannelStats(list) {
    var map = {};
    function ensure(ch) {
      ch = ch || '未标记';
      if (!map[ch]) map[ch] = { channel: ch, total: 0, pass: 0, review: 0, recommended: 0, talent: 0, scoreSum: 0 };
      return map[ch];
    }
    (list || []).forEach(function (c) {
      var r = ensure(c.channel || '未标记');
      r.total++;
      r.scoreSum += Number(c.analysis && c.analysis.score) || 0;
      if (c.analysis && c.analysis.conclusion === 'pass') r.pass++;
      if (c.stage === 'review' || c.stage === 'recommended') r.review++;
      if (c.stage === 'recommended') r.recommended++;
    });
    var ids = {};
    (list || []).forEach(function (c) { ids[c.id] = true; });
    (state.talents || []).forEach(function (t) {
      if (!ids[t.candidateId]) return;
      var cand = candidateById(t.candidateId);
      var r = ensure(t.channel || (cand && cand.channel) || '未标记');
      r.talent++;
    });
    var rows = Object.keys(map).map(function (k) {
      var r = map[k];
      r.avg = r.total ? round1(r.scoreSum / r.total) : 0;
      r.passRate = r.total ? round1(r.pass / r.total * 100) : 0;
      r.recRate = r.total ? round1(r.recommended / r.total * 100) : 0;
      r.reviewRate = r.total ? round1(r.review / r.total * 100) : 0;
      r.grade = channelGrade(r);
      return r;
    });
    rows.sort(function (a, b) { return b.recommended - a.recommended || b.recRate - a.recRate || b.passRate - a.passRate || b.total - a.total; });
    return rows;
  }
  function channelGrade(r) {
    if (!r.total) return { code: '—', label: '无数据', cls: 'ch-g-d' };
    if (r.total < 2) return { code: '观察', label: '样本少', cls: 'ch-g-c' };
    if (r.recRate >= 30) return { code: 'A', label: '高转化', cls: 'ch-g-a' };
    if (r.recRate >= 15 || r.passRate >= 50) return { code: 'B', label: '有效', cls: 'ch-g-b' };
    if (r.recommended > 0 || r.review > 0) return { code: 'C', label: '有产出', cls: 'ch-g-c' };
    return { code: 'D', label: '待观察', cls: 'ch-g-d' };
  }
  function renderChannels() {
    var job = activeJob();
    var scoped = ui.channelScope === 'job' ? activeCandidates() : state.candidates;
    var rows = collectChannelStats(scoped);
    var head = pageHead('渠道分析 / 渠道效果分析', '渠道效果分析', '按候选人来源渠道统计简历量、初筛通过率、进入复核、推荐中与人才沉淀，帮助判断哪些渠道值得继续投入。数据来自云端候选人记录。',
      '<button type="button" class="btn btn-primary" data-goto="import">+ 导入简历</button>');
    var scope = '<div class="ch-scope"><div class="filter-chips">' + [['all', '全部岗位（' + state.candidates.length + ' 份）'], ['job', '当前岗位 · ' + job.name + '（' + activeCandidates().length + ' 份）']].map(function (d) {
      return '<button type="button" class="filter-chip' + (ui.channelScope === d[0] ? ' active' : '') + '" data-channel-scope="' + d[0] + '">' + esc(d[1]) + '</button>';
    }).join('') + '</div><span class="seg-hint">渠道来自导入时选择或候选人档案「校正信息」；未填写记「未标记」</span></div>';
    if (!scoped.length) {
      viewEl.innerHTML = head + scope + '<section class="card"><div class="big-empty"><div class="big-empty-ico">' + ICONS.channels + '</div><b>还没有可分析的渠道数据</b><span>导入简历时选择来源渠道（或载入示例简历），这里会自动统计各渠道的简历量、通过率与推荐转化。</span><div class="big-empty-actions"><button type="button" class="btn btn-primary" data-goto="import">去导入简历</button></div></div></section>';
      return;
    }
    var totalN = scoped.length;
    var avgAll = round1(scoped.reduce(function (sum, c) { return sum + (Number(c.analysis && c.analysis.score) || 0); }, 0) / totalN);
    var recN = scoped.filter(function (c) { return c.stage === 'recommended'; }).length;
    var best = rows.filter(function (r) { return r.recommended > 0; }).sort(function (a, b) { return b.recRate - a.recRate || b.recommended - a.recommended; })[0];
    var kpi = '<section class="kpi-grid ch-kpis">' +
      '<div class="card kpi"><span class="kpi-label">覆盖渠道</span><b class="kpi-value">' + rows.length + '</b><span class="kpi-note">有简历记录的来源渠道</span></div>' +
      '<div class="card kpi"><span class="kpi-label">简历总量</span><b class="kpi-value">' + totalN + '</b><span class="kpi-note">' + (ui.channelScope === 'job' ? '当前岗位' : '全部岗位') + ' · 已推荐 ' + recN + ' 人</span></div>' +
      '<div class="card kpi"><span class="kpi-label">推荐转化最高</span><b class="kpi-value ch-kpi-name">' + (best ? esc(best.channel) : '暂无') + '</b><span class="kpi-note">' + (best ? '推荐 ' + best.recommended + ' 人 · 推荐率 ' + fmtNum(best.recRate) + '%' : '尚无渠道产生推荐') + '</span></div>' +
      '<div class="card kpi"><span class="kpi-label">平均匹配分</span><b class="kpi-value">' + fmtNum(avgAll) + '</b><span class="kpi-note">所有渠道简历的初筛平均分</span></div>' +
      '</section>';
    var maxTotal = rows.reduce(function (m, r) { return Math.max(m, r.total); }, 1);
    var table = '<section class="card ch-table-card"><div class="card-head"><div><h3>渠道效果明细</h3><p>按「推荐中」数量从高到低排序；推荐率 = 推荐中人数 ÷ 该渠道简历数，通过率 = 初筛通过数 ÷ 该渠道简历数。</p></div><span class="card-tag">' + rows.length + ' 个渠道</span></div>' +
      '<div class="table-wrap"><table class="ch-table"><thead><tr><th>渠道</th><th>简历数</th><th>平均分</th><th>初筛通过率</th><th>进入复核</th><th>推荐中</th><th>人才沉淀</th><th>推荐率</th><th>效果评级</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td><b class="ch-name">' + esc(r.channel) + '</b><small class="ch-sub">占比 ' + fmtNum(round1(r.total / totalN * 100)) + '%</small></td>' +
          '<td><b>' + r.total + '</b><span class="ch-bar"><i style="width:' + Math.max(4, Math.round(r.total / maxTotal * 100)) + '%"></i></span></td>' +
          '<td>' + fmtNum(r.avg) + '</td>' +
          '<td><b>' + fmtNum(r.passRate) + '%</b><small class="ch-sub">' + r.pass + ' / ' + r.total + '</small></td>' +
          '<td>' + r.review + '</td>' +
          '<td><b class="ch-rec">' + r.recommended + '</b></td>' +
          '<td>' + r.talent + '</td>' +
          '<td><b>' + fmtNum(r.recRate) + '%</b><span class="ch-bar ch-bar-green"><i style="width:' + Math.min(100, Math.max(r.recRate > 0 ? 5 : 0, r.recRate)) + '%"></i></span></td>' +
          '<td><span class="ch-grade ' + r.grade.cls + '">' + esc(r.grade.code) + ' · ' + esc(r.grade.label) + '</span></td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p class="field-hint list-foot">样本少于 2 份的渠道标注「观察 / 样本少」，仅作参考；渠道效果不等同于渠道 ROI（当前未记录渠道成本）。</p></section>';
    var dist = '<section class="card ch-dist-card"><div class="card-head"><h3>渠道结构</h3><span class="card-tag">按简历量</span></div><div class="ch-bars">' +
      rows.slice().sort(function (a, b) { return b.total - a.total; }).map(function (r) {
        return '<div class="ch-bar-row"><div class="ch-bar-head"><b>' + esc(r.channel) + '</b><span>' + r.total + ' 份 · 推荐 ' + r.recommended + '</span></div><div class="ch-bar-track"><i style="width:' + Math.max(4, Math.round(r.total / maxTotal * 100)) + '%"></i></div></div>';
      }).join('') + '</div>' +
      '<div class="ch-notes"><h5>口径说明</h5><ul><li>来源渠道来自导入时的选择（上传 / 粘贴）或候选人档案「校正信息」；未填写记「未标记」。</li><li>进入复核 = 阶段处于「人工复核」或「推荐中」；推荐中 = 人工复核确认通过；人才沉淀 = 人才库中的同渠道候选人。</li><li>效果评级是规则参考：A 高转化（≥2 份且推荐率 ≥30%）、B 有效（推荐率 ≥15% 或通过率 ≥50%）、C 有产出、D 待观察；样本 &lt;2 份标「观察」。</li><li>本页只做描述性统计，不做渠道 ROI 与因果推断；如需看投入产出，请补充渠道成本数据。</li></ul></div></section>';
    viewEl.innerHTML = head + scope + kpi + '<div class="ch-grid">' + table + dist + '</div>';
  }


  function handleInterviewAction(action, el) {
    var formId = el.dataset.id || ui.formId;
    var form = formId ? interviewFormById(formId) : null;
    if (action === 'if-new') { openInterviewFormModal(); return true; }
    if (action === 'if-open') {
      ui.formId = el.dataset.id; ui.view = 'interview';
      if (ui.drawerId) closeDrawer();
      renderSidebar(); renderInterview();
      try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
      return true;
    }
    if (action === 'if-back') {
      ui.formId = null;
      if (ui.view !== 'interview') { ui.view = 'interview'; if (ui.drawerId) closeDrawer(); renderSidebar(); }
      renderInterviewHome();
      try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
      return true;
    }
    if (action === 'if-del') {
      var f0 = interviewFormById(el.dataset.id); if (!f0) return true;
      confirmDialog({
        title: '删除面试评价表', confirmLabel: '删除', danger: true,
        html: '<p>将删除「<b>' + esc(f0.title) + '</b>」' + (f0.candidateName ? '（' + esc(f0.candidateName) + '）' : '') + '的评价表草稿与评分记录，<b>不可恢复</b>。</p>',
        onConfirm: function () {
          state.interviewForms = state.interviewForms.filter(function (x) { return x.id !== f0.id; });
          if (ui.formId === f0.id) ui.formId = null;
          addLog('删除面试评价表', f0.title, '删除草稿与评分记录');
          persist(); renderSidebar();
          if (ui.view === 'interview') renderInterview(); else renderCurrent();
          toast('已删除面试评价表', 'success');
        }
      });
      return true;
    }
    if (action === 'if-analyze-note') { analyzeNoteFromUi(); return true; }
    if (action === 'if-copy-note') {
      var n = interviewNoteById(el.dataset.id); if (!n) return true;
      copyText(noteToText(n)).then(function () { toast('已复制面试纪要初步分析', 'success'); });
      return true;
    }
    if (action === 'if-del-note') {
      var noteId = el.dataset.id;
      confirmDialog({
        title: '删除纪要分析记录', confirmLabel: '删除', danger: true,
        html: '<p>将删除这条面试纪要分析记录，原始纪要文本也会一并从云端删除，<b>不可恢复</b>。</p>',
        onConfirm: function () {
          state.interviewNotes = state.interviewNotes.filter(function (x) { return x.id !== noteId; });
          persist(); renderSidebar();
          if (ui.view === 'interview') renderInterviewHome(); else renderCurrent();
          toast('已删除纪要分析记录', 'success');
        }
      });
      return true;
    }
    if (!form) return true;
    if (action === 'if-save') {
      syncInterviewFormFromDom(form);
      form.updatedAt = new Date().toISOString();
      var sc0 = formScore(form); form.totalScore = sc0.total; form.avgScore = sc0.avg;
      persist(); renderInterviewForm(form);
      toast('评价表已保存' + (sc0.total != null ? '，综合得分 ' + fmtNum(sc0.total) + ' / 100' : ''), 'success');
      return true;
    }
    if (action === 'if-copy') {
      if (ui.view === 'interview' && ui.formId === form.id) syncInterviewFormFromDom(form);
      copyText(formToText(form)).then(function () { toast('已复制评价表文本，可粘贴给用人经理', 'success'); });
      return true;
    }
    if (action === 'if-review') {
      syncInterviewFormFromDom(form);
      var sc1 = formScore(form);
      if (sc1.unscored > 0) { toast('还有 ' + sc1.unscored + ' 项未评分：请先完成全部考察项打分，再标记 HR 已复核', 'error'); return true; }
      form.totalScore = sc1.total; form.avgScore = sc1.avg; form.updatedAt = new Date().toISOString();
      if (form.status !== 'pushed') { form.status = 'reviewed'; form.hrReviewedAt = new Date().toISOString(); }
      else if (!form.hrReviewedAt) form.hrReviewedAt = new Date().toISOString();
      addLog('HR 复核面试评价表', form.candidateName || form.jobName, '复核通过（综合得分 ' + fmtNum(form.totalScore) + ' / 100）' + (form.reviewNote ? '；意见：' + form.reviewNote.slice(0, 60) : ''));
      persist(); renderInterviewForm(form);
      toast(form.status === 'pushed' ? '已更新复核信息（已推送状态不变）' : '已标记 HR 已复核，可推送给用人部门', 'success');
      return true;
    }
    if (action === 'if-push') {
      syncInterviewFormFromDom(form);
      if (form.status === 'draft') { toast('请先点击「标记 HR 已复核」并完成全部评分，再推送部门', 'info'); return true; }
      if (form.status === 'pushed') { toast('该评价表已标记推送给部门', 'info'); return true; }
      var sc2 = formScore(form);
      form.status = 'pushed'; form.pushedAt = new Date().toISOString(); form.updatedAt = new Date().toISOString();
      form.totalScore = sc2.total; form.avgScore = sc2.avg;
      addLog('推送面试评价表', (form.candidateName || form.jobName) + ' · ' + form.round, '状态：已推送用人部门（云端记录，不自动发送）；综合得分 ' + fmtNum(form.totalScore) + ' / 100');
      persist(); renderSidebar(); renderInterviewForm(form);
      toast('已标记为推送用人部门。不会自动发送，请用「复制评价表文本」发给用人经理', 'success');
      return true;
    }
    if (action === 'if-add-item') {
      syncInterviewFormFromDom(form);
      var sec = form.sections[Number(el.dataset.sec)]; if (!sec) return true;
      sec.items.push({ id: 'if-item-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5), text: '新增考察项：请填写要考察的内容', hint: '', score: null, note: '' });
      persist(); renderInterviewForm(form); toast('已添加考察项，请填写内容并评分', 'success');
      return true;
    }
    if (action === 'if-del-item') {
      syncInterviewFormFromDom(form);
      var sec2 = form.sections[Number(el.dataset.sec)]; if (!sec2) return true;
      if ((sec2.items || []).length <= 1) { toast('每个模块至少保留 1 个考察项', 'info'); return true; }
      sec2.items = sec2.items.filter(function (x) { return x.id !== el.dataset.item; });
      persist(); renderInterviewForm(form); toast('已删除考察项', 'success');
      return true;
    }
    return false;
  }

  function onViewClick(e) {
    var t = e.target;
    var retryBtn = t.closest('[data-action="cloud-retry"]');
    if (retryBtn) { cloudBoot(); return; }
    var goto = t.closest('[data-goto]');
    if (goto) { e.preventDefault(); tryNavigate(goto.dataset.goto); return; }

    var layerTab = t.closest('[data-layer-tab]');
    if (layerTab && ui.view === 'profile') { ui.profileTab = layerTab.dataset.layerTab; renderKeywordPanel(); updateProfileMeta(); return; }

    var ifTab = t.closest('[data-interview-tab]');
    if (ifTab && ui.view === 'interview') { ui.formId = null; ui.interviewTab = ifTab.dataset.interviewTab === 'notes' ? 'notes' : 'forms'; renderInterviewHome(); return; }

    var chScope = t.closest('[data-channel-scope]');
    if (chScope && ui.view === 'channels') { ui.channelScope = chScope.dataset.channelScope === 'job' ? 'job' : 'all'; renderChannels(); return; }

    var projTab = t.closest('[data-proj-tab]');
    if (projTab && ui.view === 'projects') {
      var pt = projTab.dataset.projTab;
      ui.projectsTab = (pt === 'requisitions' || pt === 'positions') ? pt : 'projects';
      renderProjects(); return;
    }

    var dashTabBtn = t.closest('[data-dash-tab]');
    if (dashTabBtn && ui.view === 'overview') {
      ui.dashTab = dashTabBtn.dataset.dashTab === 'log' ? 'log' : 'todo';
      renderOverview(); return;
    }

    var projToast = t.closest('[data-action="goto-project-card"]');
    if (projToast && ui.view === 'projects') { gotoProjectCard(projToast.dataset.id); return; }

    var projFilter = t.closest('[data-proj-filter]');
    if (projFilter && ui.view === 'projects') { ui.projFilter = projFilter.dataset.projFilter; renderProjectsList(); return; }

    var reqFilter = t.closest('[data-req-filter]');
    if (reqFilter && ui.view === 'projects') { ui.reqFilter = reqFilter.dataset.reqFilter; renderRequisitionsList(); return; }

    var jdFilter = t.closest('[data-jd-filter]');
    if (jdFilter && ui.view === 'jd') { ui.jdFilter = jdFilter.dataset.jdFilter; renderJd(); return; }

    var poolStage = t.closest('[data-pool-stage]');
    if (poolStage && ui.view === 'pool') { ui.poolStage = poolStage.dataset.poolStage; renderPoolFilters(); renderPoolTable(); return; }

    var reviewFilter = t.closest('[data-review-filter]');
    if (reviewFilter && ui.view === 'review') { ui.reviewFilter = reviewFilter.dataset.reviewFilter; renderReview(); return; }

    var reviewTag = t.closest('[data-review-tag]');
    if (reviewTag && ui.view === 'review') { ui.reviewTag = reviewTag.dataset.reviewTag; renderReview(); return; }

    var talentTag = t.closest('[data-talent-tag]');
    if (talentTag && ui.view === 'talent') { ui.talentTag = talentTag.dataset.talentTag; renderTalent(); return; }

    var tplBtn = t.closest('[data-tpl]');
    if (tplBtn) {
      var tplId = tplBtn.dataset.tpl; closeModal();
      guardProceed(function () { createJobFromTemplate(tplId); });
      return;
    }

    var importTab = t.closest('[data-import-tab]');
    if (importTab && ui.view === 'import') { ui.importTab = importTab.dataset.importTab; renderImportPanel(); return; }

    var filterChip = t.closest('[data-pool-filter]');
    if (filterChip && ui.view === 'pool') { ui.poolFilter = filterChip.dataset.poolFilter; renderPoolFilters(); renderPoolTable(); return; }

    var viewCand = t.closest('[data-view-candidate]');
    if (viewCand) { openDrawer(viewCand.dataset.viewCandidate); return; }

    var row = t.closest('tr.pool-row');
    if (row && !t.closest('button')) { openDrawer(row.dataset.id); return; }

    var aiCard = t.closest('.ai-card[data-ai-id]');
    if (aiCard && ui.view === 'ai' && !t.closest('button')) { toggleAiCard(aiCard.dataset.aiId); return; }

    /* 导入页主按钮 */
    if (ui.view === 'import') {
      if (t.closest('#btn-process-paste')) { processPaste(); return; }
      if (t.closest('#btn-process-files')) { processPendingFiles(); return; }
    }

    /* 上传区域与文件选择 */
    if (ui.view === 'import' && t.id !== 'file-input' && t.closest('#dropzone') && !ui.importState.processing) {
      var fi = qs('#file-input'); if (fi) fi.click(); return;
    }

    var actEl = t.closest('[data-action]');
    if (!actEl) return;
    var action = actEl.dataset.action;

    if (action === 'load-samples') { loadSamples(); return; }
    if (action === 'remove-samples') { removeSamples(); return; }
    if (action === 'view-candidate') { openDrawer(actEl.dataset.viewCandidate); return; }

    /* 全局动作：招聘需求 / 项目 / JD / AI 筛选 / 人才库（任意视图可触发） */
    if (action === 'new-requisition') { openRequisitionModal(); return; }
    if (action === 'convert-requisition') { convertRequisition(actEl.dataset.id); return; }
    if (action === 'close-requisition') { closeRequisition(actEl.dataset.id); return; }
    if (action === 'reopen-requisition') { reopenRequisition(actEl.dataset.id); return; }
    if (action === 'delete-requisition') { deleteRequisition(actEl.dataset.id); return; }
    if (action === 'view-project' || action === 'open-project') { openProject(actEl.dataset.id); return; }
    if (action === 'proj-pause') { updateProjectStatus(actEl.dataset.id, 'paused'); return; }
    if (action === 'proj-resume') { updateProjectStatus(actEl.dataset.id, 'active'); return; }
    if (action === 'proj-done') { updateProjectStatus(actEl.dataset.id, 'done'); return; }
    if (action === 'proj-delete') { deleteProject(actEl.dataset.id); return; }
    if (action === 'switch-job') {
      if (actEl.dataset.id === state.activeJobId) { toast('当前已是该人才画像', 'info'); return; }
      switchJob(actEl.dataset.id); toast('已切换到画像「' + activeJob().name + '」', 'success'); return;
    }
    if (action === 'new-jd') { openJdEditor({ blank: true }); return; }
    if (action === 'jd-from-profile') { openJdEditor({}); return; }
    if (action === 'jd-to-profile') { openJdProfileModal({ reset: true, jdId: actEl.dataset.id || '' }); return; }
    if (action === 'edit-jd') { openJdEditor({ id: actEl.dataset.id }); return; }
    if (action === 'preview-jd') { previewJd(actEl.dataset.id); return; }
    if (action === 'publish-jd') { publishJd(actEl.dataset.id); return; }
    if (action === 'close-jd') { closeJd(actEl.dataset.id); return; }
    if (action === 'copy-jd') { copyJd(actEl.dataset.id); return; }
    if (action === 'delete-jd') { deleteJd(actEl.dataset.id); return; }
    if (action === 'queue-all') { queueAllImported(); return; }
    if (action === 'screen-all') { runAiScreening(); return; }
    if (action === 'rescreen-stale') { rescreenStale(); return; }
    if (action === 'toggle-ai-card') { toggleAiCard(actEl.dataset.id); return; }
    if (action === 'quick-pass') { quickDecision(actEl.dataset.id, 'pass'); return; }
    if (action === 'quick-reject') { quickDecision(actEl.dataset.id, 'reject'); return; }
    if (action === 'remove-talent') { removeTalent(actEl.dataset.id); return; }
    if (action === 'export-talent-csv') { exportTalentCSV(); return; }
    if (action === 'template-new') { openTemplateModal(); return; }
    if (action === 'edit-username') { editUserName(); return; }
    if (action === 'dash-search-go') { openGlobalSearchFromDash(); return; }
    if (action === 'dash-bell') {
      var todoCard = qs('.db-todo-card');
      if (todoCard) {
        try { todoCard.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { todoCard.scrollIntoView(); }
        todoCard.classList.remove('flash'); void todoCard.offsetWidth; todoCard.classList.add('flash');
      }
      return;
    }
    if (action === 'goto-project-card') { gotoProjectCard(actEl.dataset.id); return; }
    if (action === 'edit-job-profile') { gotoProfileForJob(actEl.dataset.id); return; }
    if (action === 'job-pool') { gotoPoolForJob(actEl.dataset.id); return; }
    if (action === 'dash-search-talent') { dashSearchTalent(); return; }
    if (action === 'ai-profile') { openAiProfileModal(null); return; }
    if (action === 'edit-corrections') { openCorrectionModal(); return; }
    if (action.indexOf('if-') === 0) { handleInterviewAction(action, actEl); return; }

    if (ui.view === 'profile') {
      if (action === 'add-keyword') {
        var layer = ui.profileTab;
        draftJob.keywords[layer] = draftJob.keywords[layer] || [];
        draftJob.keywords[layer].push({ text: '', synonyms: [], weight: 3 });
        renderKeywordPanel(); updateProfileMeta();
        var texts = qsa('.kw-text', panelEl);
        if (texts.length) texts[texts.length - 1].focus();
        return;
      }
      if (action === 'delete-keyword') {
        var idx = Number(actEl.dataset.kwIndex);
        draftJob.keywords[ui.profileTab].splice(idx, 1);
        renderKeywordPanel(); updateProfileMeta();
        return;
      }
      if (action === 'save-profile') { saveProfile(); return; }
      if (action === 'reset-profile') {
        if (!isProfileDirty()) { toast('当前没有需要还原的修改', 'info'); return; }
        confirmDialog({
          title: '放弃未保存的修改', confirmLabel: '放弃修改', danger: false,
          html: '<p>将丢弃当前未保存的画像修改，还原为上次保存的版本。</p>',
          onConfirm: function () { draftJob = clone(activeJob()); renderProfile(); toast('已还原为上次保存的版本', 'info'); }
        });
        return;
      }
      if (action === 'duplicate-job') { duplicateActiveJob(); return; }
      if (action === 'delete-job') { deleteActiveJob(); return; }
      if (action === 'add-exclude') { addExcludeFromInput(); return; }
      if (action === 'remove-exclude') {
        var ei = Number(actEl.dataset.index);
        draftJob.exclude.splice(ei, 1);
        renderExcludeChips(); updateProfileMeta();
        return;
      }
    }

    if (ui.view === 'import') {
      if (action === 'remove-file') {
        if (ui.importState.processing) return;
        var fid = actEl.dataset.id;
        ui.importState.pending = ui.importState.pending.filter(function (f) { return f.id !== fid; });
        renderPendingList();
        return;
      }
      if (action === 'clear-files') { ui.importState.pending = []; renderPendingList(); return; }
    }

    if (ui.view === 'pool') {
      if (action === 'export-csv') { exportCSV(); return; }
      if (action === 'clear-pool-filters') { ui.poolFilter = 'all'; ui.poolStage = 'all'; ui.poolSearch = ''; var ps = qs('#pool-search'); if (ps) ps.value = ''; renderPoolFilters(); renderPoolTable(); return; }
      if (action === 'rescore') { rescoreActiveJob(); return; }
      if (action === 'goto-review') { ui.poolFilter = 'review'; ui.poolSearch = ''; switchViewDirect('pool'); return; }
    }

    if (ui.view === 'overview') {
      if (action === 'goto-review') { ui.poolFilter = 'review'; ui.poolSearch = ''; switchViewDirect('pool'); return; }
      if (action === 'rescore') { rescoreActiveJob(); return; }
    }

    if (ui.view === 'audit') {
      if (action === 'generate-report') { generateAuditReport(); return; }
      if (action === 'copy-report') { copyReport(); return; }
      if (action === 'download-report') { downloadReport(); return; }
      if (action === 'export-log') { exportLogCSV(); return; }
      if (action === 'rescore') { rescoreActiveJob(); return; }
    }

    if (ui.view === 'about') {
      if (action === 'export-backup') { exportBackup(); return; }
      if (action === 'import-backup') { backupMode = 'replace'; if (backupInput) backupInput.click(); return; }
      if (action === 'merge-backup') { backupMode = 'merge'; if (backupInput) backupInput.click(); return; }
      if (action === 'reset-all') { resetAllData(); return; }
    }
  }

  function onViewInput(e) {
    var t = e.target;
    if (ui.view === 'import' && (t.id === 'paste-text' || t.id === 'paste-name')) { queuePasteDraftSave(); return; }
    if (ui.view === 'overview' && t.id === 'dash-search') { ui.dashSearch = t.value; return; }
    if (ui.view === 'interview' && t.id === 'note-text') { ui.noteDraft = t.value; return; }
    if (ui.view === 'interview' && t.id === 'if-review-note') { var fr = interviewFormById(ui.formId); if (fr) fr.reviewNote = t.value; return; }
    if (ui.view === 'interview' && ui.formId && t.closest && t.closest('.if-section')) {
      var frForm = interviewFormById(ui.formId);
      if (frForm) {
        var secEl = t.closest('.if-section'), secIdx = Number(secEl.dataset.secIndex), secObj = frForm.sections[secIdx];
        if (secObj && t.dataset.ifSec) {
          if (t.dataset.ifSec === 'title') secObj.title = t.value;
          else if (t.dataset.ifSec === 'weight') secObj.weight = t.value === '' ? 0 : Number(t.value);
        } else if (secObj && t.dataset.ifField) {
          var itemEl = t.closest('.if-item');
          var itObj = itemEl ? (secObj.items || []).filter(function (x) { return x.id === itemEl.dataset.itemId; })[0] : null;
          if (itObj) {
            if (t.dataset.ifField === 'score') itObj.score = t.value === '' ? null : Number(t.value);
            else itObj[t.dataset.ifField] = t.value;
          }
        }
      }
      return;
    }
    if (ui.view === 'profile' && draftJob) {
      if (t.dataset.bind) {
        var path = t.dataset.bind, val = t.value;
        if (path === 'gates.education') draftJob.gates.education = val;
        else if (path === 'gates.minYears') draftJob.gates.minYears = val === '' ? '' : Number(val);
        else if (path === 'gates.mustMin') draftJob.gates.mustMin = val === '' ? '' : Number(val);
        else if (path === 'thresholds.pass') draftJob.thresholds.pass = val === '' ? '' : Number(val);
        else if (path === 'thresholds.review') draftJob.thresholds.review = val === '' ? '' : Number(val);
        else draftJob[path] = val;
        updateProfileMeta();
        return;
      }
      if (t.dataset.weight) {
        draftJob.layerWeights[t.dataset.weight] = t.value === '' ? '' : Number(t.value);
        updateProfileMeta();
        return;
      }
      if (t.dataset.kwField) {
        var row = t.closest('.kw-row'); if (!row) return;
        var idx = Number(row.dataset.kwIndex), list = draftJob.keywords[ui.profileTab] || [], k = list[idx];
        if (!k) return;
        if (t.dataset.kwField === 'text') k.text = t.value;
        else if (t.dataset.kwField === 'synonyms') k.synonyms = String(t.value || '').split(/[,，;；]/).map(function (s) { return s.trim(); }).filter(Boolean);
        else if (t.dataset.kwField === 'weight') k.weight = Number(t.value) || 3;
        updateProfileMeta();
        return;
      }
    }
    if (ui.view === 'pool' && t.id === 'pool-search') {
      ui.poolSearch = t.value; renderPoolTable(); return;
    }
    if (ui.view === 'jd' && t.id === 'jd-search') {
      ui.jdSearch = t.value; renderJdList(); return;
    }
    if (ui.view === 'talent' && t.id === 'talent-search') {
      ui.talentSearch = t.value; renderTalentList(); return;
    }
  }

  function onViewChange(e) {
    var t = e.target;
    if (t.id === 'file-input') { addFiles(t.files); t.value = ''; return; }
    if ((t.id === 'import-channel' || t.id === 'paste-channel')) { ui.importChannel = t.value; if (t.id === 'paste-channel') queuePasteDraftSave(); return; }
    if (t.id === 'talent-sort' && ui.view === 'talent') { ui.talentSort = t.value; renderTalentList(); return; }
    if (t.id === 'note-cand' && ui.view === 'interview') { ui.noteCandId = t.value; renderInterviewHome(); return; }
    if (t.id === 'pool-sort' && ui.view === 'pool') { ui.poolSort = t.value; renderPoolTable(); return; }
    if (t.dataset && t.dataset.kwField === 'weight' && ui.view === 'profile' && draftJob) {
      var row = t.closest('.kw-row'); if (!row) return;
      var k = draftJob.keywords[ui.profileTab][Number(row.dataset.kwIndex)];
      if (k) { k.weight = Number(t.value) || 3; updateProfileMeta(); }
      return;
    }
    if (t.tagName === 'SELECT' && t.dataset.bind === 'gates.education' && ui.view === 'profile') {
      if (draftJob) { draftJob.gates.education = t.value; updateProfileMeta(); }
    }
  }

  function onViewKeydown(e) {
    if (e.key === 'Enter' && e.target && e.target.id === 'exclude-input') { e.preventDefault(); addExcludeFromInput(); return; }
    if (e.key === 'Enter' && e.target && e.target.id === 'pool-search') { e.preventDefault(); renderPoolTable(); return; }
    if (e.key === 'Enter' && e.target && e.target.id === 'dash-talent-search') { e.preventDefault(); dashSearchTalent(); return; }
    if (e.key === 'Enter' && e.target && e.target.id === 'dash-search') { e.preventDefault(); openGlobalSearchFromDash(); return; }
    if (e.key === 'Enter' && e.target && e.target.classList && e.target.classList.contains('ai-card')) {
      e.preventDefault(); toggleAiCard(e.target.dataset.aiId); return;
    }
    if (e.key === 'Enter' && e.target && e.target.classList && e.target.classList.contains('pool-row')) { openDrawer(e.target.dataset.id); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.tagName === 'TR' && e.target.classList.contains('pool-row')) { e.preventDefault(); openDrawer(e.target.dataset.id); }
  }

  function onDrop(e) {
    if (ui.view !== 'import') return;
    var dz = e.target.closest && e.target.closest('#dropzone');
    if (!dz) return;
    e.preventDefault(); dz.classList.remove('dragover');
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  }

  function onSidebarNavClick(e) {
    var btn = e.target.closest('[data-nav]'); if (!btn) return;
    tryNavigate(btn.dataset.nav);
  }

  function onModalClick(e) {
    var tplBtn = e.target.closest('[data-tpl]');
    if (tplBtn) {
      var tplId = tplBtn.dataset.tpl; closeModal();
      guardProceed(function () { createJobFromTemplate(tplId); });
      return;
    }
    var gsHit = e.target.closest('[data-gs-kind]');
    if (gsHit) { handleGlobalHit(gsHit.dataset.gsKind, gsHit.dataset.gsId); return; }
    var jdpBtn = e.target.closest('[data-jdp-op]');
    if (jdpBtn) {
      e.preventDefault();
      var jdOp = jdpBtn.dataset.jdpOp;
      if (jdOp === 'pick') {
        var jdpInp = qs('#jdp-file-input');
        if (jdpInp) { try { jdpInp.value = ''; } catch (err1) { /* ignore */ } jdpInp.click(); }
      } else if (jdOp === 'fill-profile') fillJdFromProfile();
      return;
    }
    var attachBtn = e.target.closest('[data-attach-op]');
    if (attachBtn) { e.preventDefault(); handleAttachOp(attachBtn.dataset.attachOp, attachBtn.dataset.kind); return; }
    if (e.target.closest('[data-modal-close]')) { closeModal(); ui.pendingProceed = null; return; }
    var btn = e.target.closest('[data-modal-action]');
    if (!btn) return;
    var idx = Number(btn.dataset.modalAction), act = modalActions[idx];
    if (!act) return;
    var keep = act.keepOpen === true;
    if (!keep) closeModal();
    if (act.onClick) act.onClick();
  }

  function onDrawerClick(e) {
    var dec = e.target.closest('[data-decision]');
    if (dec) {
      ui.drawerDecision = dec.dataset.decision;
      qsa('.decision-btn', drawerEl).forEach(function (b) { b.classList.toggle('active', b === dec); });
      return;
    }
    var act = e.target.closest('[data-action]'); if (!act) return;
    var a = act.dataset.action;
    if (a === 'close-drawer') closeDrawer();
    else if (a === 'save-decision') saveDecision();
    else if (a === 'copy-prompt') copyCandidatePrompt();
    else if (a === 'delete-candidate') confirmDeleteCandidate();
    else if (a === 'queue-candidate') queueCandidate(currentDrawerCandidate());
    else if (a === 'screen-one') screenOne(currentDrawerCandidate());
    else if (a === 'edit-corrections') openCorrectionModal();
  }

  function onKeyDown(e) {
    if ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 'k') {
      if (!modalRoot || modalRoot.hidden) {
        e.preventDefault();
        if (ui.view !== 'overview') tryNavigate('overview');
        setTimeout(function () { var inp = qs('#dash-search'); if (inp) { inp.focus(); inp.select(); } }, 80);
      }
      return;
    }
    if (e.key !== 'Escape') return;
    if (modalRoot && !modalRoot.hidden) { closeModal(); ui.pendingProceed = null; return; }
    if (ui.drawerId) closeDrawer();
  }

  /* ---------------- 弹窗内附件上传监听 ---------------- */

  function onModalChange(e) {
    var t = e.target;
    if (!t || !t.id) return;
    if (t.id === 'jdp-jd') {
      var pickedJd = t.value ? jdById(t.value) : null;
      if (!jdpState) jdpState = { jdId: '', text: '', sug: null, target: '', meta: null, fileNote: '', error: '', parsing: false };
      jdpState.jdId = pickedJd ? pickedJd.id : '';
      jdpState.text = pickedJd ? composeJdSourceText(pickedJd) : '';
      jdpState.sug = null; jdpState.target = ''; jdpState.fileNote = ''; jdpState.error = '';
      jdpState.meta = pickedJd ? { title: pickedJd.title || '', dept: pickedJd.dept || '', level: pickedJd.level || '' } : null;
      openJdProfileModal();
      return;
    }
    if (t.id === 'jdp-file-input') {
      var jdpFile = t.files && t.files[0];
      try { t.value = ''; } catch (e3) { /* ignore */ }
      if (jdpFile) handleJdProfileFile(jdpFile);
      return;
    }
    if (t.id === 'jdp-target') {
      if (jdpState) jdpState.target = t.value;
      return;
    }
    if (t.id === 'req-attach-input' || t.id === 'jd-attach-input') {
      var f = t.files && t.files[0];
      var kind = t.id.indexOf('req-') === 0 ? 'req' : 'jd';
      try { t.value = ''; } catch (e2) { /* ignore */ }
      if (f) handleAttachFile(kind, f);
    }
  }
  function onModalDragOver(e) {
    var box = e.target.closest && e.target.closest('#attach-block'); if (!box) return;
    e.preventDefault(); box.classList.add('dragover');
  }
  function onModalDragLeave(e) {
    var box = e.target.closest && e.target.closest('#attach-block'); if (box) box.classList.remove('dragover');
  }
  function onModalDrop(e) {
    var box = e.target.closest && e.target.closest('#attach-block'); if (!box) return;
    e.preventDefault(); box.classList.remove('dragover');
    var kind = box.dataset.attachKind === 'jd' ? 'jd' : 'req';
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) handleAttachFile(kind, f);
  }

  /* ---------------- 初始化 ---------------- */

  function init() {
    viewEl = qs('#view'); navEl = qs('#nav');
    drawerEl = qs('#drawer'); drawerOverlay = qs('#drawer-overlay');
    modalRoot = qs('#modal-root'); toastRoot = qs('#toast-root'); backupInput = qs('#backup-file');

    navEl.addEventListener('click', onSidebarNavClick);
    viewEl.addEventListener('click', onViewClick);
    viewEl.addEventListener('input', onViewInput);
    viewEl.addEventListener('change', onViewChange);
    viewEl.addEventListener('keydown', onViewKeydown);
    viewEl.addEventListener('dragover', function (e) { var dz = e.target.closest && e.target.closest('#dropzone'); if (dz) { e.preventDefault(); dz.classList.add('dragover'); } });
    viewEl.addEventListener('dragleave', function (e) { var dz = e.target.closest && e.target.closest('#dropzone'); if (dz) dz.classList.remove('dragover'); });
    viewEl.addEventListener('drop', onDrop);

    drawerEl.addEventListener('click', onDrawerClick);
    drawerEl.addEventListener('input', function (e) { if (e.target.id === 'drawer-note') ui.drawerNote = e.target.value; });
    drawerEl.addEventListener('change', function (e) { if (e.target.classList && e.target.classList.contains('drawer-name')) renameCandidate(e.target); });
    drawerOverlay.addEventListener('click', closeDrawer);
    modalRoot.addEventListener('click', onModalClick);
    modalRoot.addEventListener('change', onModalChange);
    modalRoot.addEventListener('dragover', onModalDragOver);
    modalRoot.addEventListener('dragleave', onModalDragLeave);
    modalRoot.addEventListener('drop', onModalDrop);
    backupInput.addEventListener('change', function () { var f = backupInput.files && backupInput.files[0]; backupInput.value = ''; if (f) handleImportBackupFile(f, backupMode); });
    document.addEventListener('keydown', onKeyDown);

    if (!db) {
      cloud.error = '未连接云端数据源';
      viewEl.innerHTML = '<section class="card"><div class="big-empty"><div class="big-empty-ico">' + ICONS.overview + '</div><b>未连接云端数据源</b><span>请从资料库中的工作台链接打开本页面，页面会自动连接云端数据表。</span></div></section>';
      updateStorageChip();
      return;
    }
    cloudBoot();
  }

  /* 云端数据就绪后的首屏渲染（含测试 / 截图钩子：window.__QA__ = { demo:true, view:'pool', drawer:0, auditGenerate:true }） */
  function renderAfterBoot() {
    var qa = window.__QA__ || null;
    if (qa) {
      if (qa.demo && !state.candidates.length) {
        D.SAMPLE_RESUMES.forEach(function (s) { importResume(s.text, { fileName: s.fileName, source: 'sample', providedName: s.name, channel: s.channel || '未标记' }); });
        persist();
      }
      if (qa.profileTab) ui.profileTab = qa.profileTab;
    }
    var startView = 'overview';
    if (qa && qa.view && VIEW_NAMES.indexOf(qa.view) !== -1) startView = qa.view;
    ui.view = startView;
    renderSidebar();
    renderCurrent();
    if (qa) {
      if (qa.auditGenerate) generateAuditReport();
      if (qa.modal === 'template') openTemplateModal();
      if (qa.modal === 'requisition') openRequisitionModal();
      if (qa.modal === 'jd') openJdEditor({ blank: false });
      if (qa.drawer !== undefined && qa.drawer !== null) {
        var cs = activeCandidates();
        var idx = qa.drawer === 'last' ? cs.length - 1 : Number(qa.drawer);
        if (cs[idx]) openDrawer(cs[idx].id);
      }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
