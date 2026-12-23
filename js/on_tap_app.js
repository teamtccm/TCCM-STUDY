// ==========================================
// TCCM-STUDY: CÔNG CỤ ÔN TẬP (TINH GỌN)
// 2 Môn tách biệt: Phân Tích HĐKD (111 câu) & Quảng Cáo (101 câu)
// ==========================================
(function () {
    const STORAGE_KEY = 'tccm_ontap_state_v4';

    const SUBJECTS = {
        pthdkd: {
            id: 'pthdkd',
            label: 'Phân Tích HĐKD',
            shortDesc: '4 nhóm · 111 câu',
            badge: '111 câu',
            icon: 'fa-chart-line',
            activeCardClass: 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-200/70',
            idleCardClass: 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300',
            defaultLevel: 'long',
            tabs: [
                { id: 'long', label: '1. Câu dài', count: 12 },
                { id: 'tip', label: '2. Mẹo từ khóa', count: 38 },
                { id: 'easy', label: '3. Dễ / Logic', count: 51 },
                { id: 'trap', label: '4. Lừa / Bẫy', count: 10 },
                { id: 'all', label: 'Tất cả', count: 111 },
                { id: 'wrong', label: 'Câu sai', count: 0 }
            ]
        },
        quangcao: {
            id: 'quangcao',
            label: 'Quảng Cáo',
            shortDesc: '4 nhóm · 101 câu',
            badge: '101 câu',
            icon: 'fa-bullhorn',
            activeCardClass: 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-200/70',
            idleCardClass: 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300',
            defaultLevel: 'long',
            tabs: [
                { id: 'long', label: '1. Câu dài', count: 9 },
                { id: 'tip', label: '2. Mẹo từ khóa', count: 39 },
                { id: 'easy', label: '3. Dễ / Logic', count: 41 },
                { id: 'trap', label: '4. Lừa / Bẫy', count: 12 },
                { id: 'all', label: 'Tất cả', count: 101 },
                { id: 'wrong', label: 'Câu sai', count: 0 }
            ]
        }
    };

    function blankSubjectState(defaultLevel) {
        return {
            level: defaultLevel,
            mode: 'quiz',
            shuffled: false,
            currentIdx: 0,
            answers: {},
            wrongIds: [],
            wrongSessionIds: [],
            wrongAnswers: {},
            orderIds: null
        };
    }

    let state = {
        subject: 'pthdkd',
        subjects: {
            pthdkd: blankSubjectState('long'),
            quangcao: blankSubjectState('long')
        }
    };

    function getSubCfg() {
        return SUBJECTS[state.subject] || SUBJECTS.pthdkd;
    }

    function getSubState() {
        if (!state.subjects[state.subject]) {
            state.subjects[state.subject] = blankSubjectState(getSubCfg().defaultLevel);
        }
        return state.subjects[state.subject];
    }

    function getDataset(sid) {
        const target = sid || state.subject;
        if (target === 'quangcao') {
            return window.ON_TAP_QUANGCAO_DATA || { mcqs: [], essays: [] };
        }
        return window.ON_TAP_PTHDKD_DATA || { mcqs: [], essays: [] };
    }

    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return;
            const p = JSON.parse(raw);
            if (p && typeof p === 'object') {
                if (p.subject && SUBJECTS[p.subject]) state.subject = p.subject;
                if (p.subjects && typeof p.subjects === 'object') {
                    Object.keys(SUBJECTS).forEach(sid => {
                        const saved = p.subjects[sid];
                        if (saved && typeof saved === 'object') {
                            const base = blankSubjectState(SUBJECTS[sid].defaultLevel);
                            base.answers = saved.answers || {};
                            base.wrongIds = Array.isArray(saved.wrongIds) ? saved.wrongIds : [];
                            if (saved.level && SUBJECTS[sid].tabs.some(t => t.id === saved.level)) {
                                base.level = saved.level;
                            }
                            state.subjects[sid] = base;
                        }
                    });
                }
            }
        } catch (e) {}
    }

    function saveState() {
        try {
            const slim = {};
            Object.keys(state.subjects).forEach(sid => {
                const s = state.subjects[sid];
                slim[sid] = {
                    level: s.level,
                    answers: s.answers,
                    wrongIds: s.wrongIds
                };
            });
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                subject: state.subject,
                subjects: slim
            }));
        } catch (e) {}
    }

    function esc(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function escRe(str) {
        return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function highlight(text, keywords, variant) {
        let html = esc(text);
        if (!Array.isArray(keywords) || !keywords.length) return html;
        const cls = variant === 'trap'
            ? 'bg-rose-100 text-rose-800 font-black px-1 rounded'
            : 'bg-amber-200/80 text-slate-900 font-extrabold px-1 rounded';

        const sorted = [...new Set(keywords.filter(k => k && k.length >= 2))]
            .sort((a, b) => b.length - a.length);

        sorted.forEach(kw => {
            try {
                const re = new RegExp(`(${escRe(esc(kw))})`, 'gi');
                html = html.replace(/(<[^>]+>)|([^<]+)/g, (m, tag, txt) =>
                    tag ? tag : txt.replace(re, `<mark class="${cls}">$1</mark>`)
                );
            } catch (e) {}
        });
        return html;
    }

    function getList() {
        const mcqs = getDataset().mcqs || [];
        const s = getSubState();
        let list = mcqs;
        if (s.level === 'wrong') {
            const ws = new Set(s.wrongSessionIds.length ? s.wrongSessionIds : s.wrongIds);
            list = mcqs.filter(m => ws.has(m.gid));
        } else if (s.level !== 'all' && s.level !== 'essays') {
            list = mcqs.filter(m => m.group === s.level);
        }
        if (s.shuffled && Array.isArray(s.orderIds)) {
            const pos = new Map(s.orderIds.map((id, i) => [id, i]));
            list = [...list].sort((a, b) => (pos.get(a.gid) ?? 9999) - (pos.get(b.gid) ?? 9999));
        }
        return list;
    }

    function getBadge(item) {
        if (item.group === 'trap') {
            return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-50 text-rose-600 border border-rose-200">⚠ Lừa / Bẫy</span>`;
        }
        if (item.group === 'long') {
            return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">⚡ Câu dài</span>`;
        }
        if (item.group === 'tip' || item.group === 'knowledge') {
            return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-600 border border-indigo-200">💡 Mẹo từ khóa</span>`;
        }
        if (item.is_clearly_longest) {
            return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">⚡ Mẹo: Dài nhất</span>`;
        }
        if (item.group === 'easy') {
            return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">✓ Dễ · Logic</span>`;
        }
        return '';
    }

    function renderMcq(item, idx, total) {
        const s = getSubState();
        const chosen = s.level === 'wrong' ? s.wrongAnswers[item.gid] : s.answers[item.gid];
        const revealed = s.mode === 'study' || chosen !== undefined;
        const letters = ['A', 'B', 'C', 'D'];
        const trapWords = ['KHÔNG PHẢI', 'KHÔNG', 'NGOẠI TRỪ', 'SAI', 'CHƯA ĐÚNG', 'LỰA CHỌN'];

        const qHtml = item.group === 'trap'
            ? highlight(item.question, trapWords, 'trap')
            : esc(item.question);

        const optionsHtml = item.options.map((opt, i) => {
            const isCorrect = i === item.best_idx;
            const isChosen = chosen === i;

            let rowCls = 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800';
            let keyCls = 'bg-slate-100 text-slate-600';
            let icon = '';
            let body = esc(opt);

            if (revealed) {
                if (isCorrect) {
                    rowCls = 'bg-emerald-50 border-emerald-500 text-emerald-950';
                    keyCls = 'bg-emerald-600 text-white';
                    icon = `<i class="fa-solid fa-check text-emerald-600 text-sm shrink-0"></i>`;
                    body = highlight(opt, item.highlight_keywords || [], 'norm');
                } else if (isChosen) {
                    rowCls = 'bg-rose-50 border-rose-400 text-rose-900';
                    keyCls = 'bg-rose-500 text-white';
                    icon = `<i class="fa-solid fa-xmark text-rose-500 text-sm shrink-0"></i>`;
                } else {
                    rowCls = 'bg-slate-50/50 border-slate-100 text-slate-400';
                    keyCls = 'bg-slate-100 text-slate-400';
                }
            }

            const locked = revealed ? 'disabled' : '';
            return `
                <button ${locked} onclick="window.onTapSelectOption(${item.gid}, ${i})"
                    class="w-full text-left flex items-center gap-3 p-3 rounded-xl border transition ${rowCls} ${locked ? 'cursor-default' : 'cursor-pointer active:scale-[0.99]'}">
                    <span class="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${keyCls}">${letters[i] || i + 1}</span>
                    <span class="flex-1 text-[13.5px] font-medium leading-snug">${body}</span>
                    ${icon}
                </button>
            `;
        }).join('');

        const badge = getBadge(item);
        const tagTxt = item.tag ? ` · ${esc(item.tag)}` : '';
        const tipHtml = (revealed && item.tip) ? `
            <div class="mt-3 px-3.5 py-2.5 rounded-xl text-xs leading-relaxed border ${item.group === 'trap' ? 'bg-rose-50/70 border-rose-200 text-rose-900' : 'bg-amber-50/70 border-amber-200 text-slate-800'}">
                <span class="font-bold">${item.group === 'trap' ? 'Cảnh báo bẫy:' : 'Ghi nhớ:'}</span>
                ${highlight(item.tip, item.highlight_keywords || [], item.group === 'trap' ? 'trap' : 'norm')}
            </div>
        ` : '';

        return `
            <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
                <div class="flex items-center justify-between gap-2 mb-3">
                    <span class="text-xs font-bold text-slate-400">Câu ${idx + 1} / ${total}${tagTxt}</span>
                    ${badge}
                </div>
                <div class="text-[15px] font-bold text-slate-900 leading-relaxed mb-4">${qHtml}</div>
                <div class="space-y-2">${optionsHtml}</div>
                ${tipHtml}
            </div>
        `;
    }

    function renderEssays() {
        const essays = getDataset().essays || [];
        const kws = ['Middle of Funnel', 'MOFU', 'giật tít', 'niềm tin', 'chuyển đổi', 'TOFU', 'BOFU', 'phễu', 'AIDA', 'USP', 'CTA'];

        return essays.map(e => {
            const formatted = esc(e.model_answer || '')
                .replace(/\n/g, '<br>')
                .replace(/(^|<br>)(\d+\.\s+[^:<]+:)/g, '$1<strong class="text-slate-900 block mt-2.5 mb-0.5">$2</strong>');

            return `
                <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 mb-3.5">
                    <div class="text-xs font-bold text-violet-600 mb-1.5">Câu tự luận ${e.idx}/2</div>
                    <div class="text-[15px] font-bold text-slate-900 leading-relaxed mb-3">${esc(e.question)}</div>
                    <div class="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700 leading-relaxed">
                        ${highlight(formatted, kws, 'norm').replace(/&lt;br&gt;/g, '<br>').replace(/&lt;(\/?strong[^&]*)&gt;/g, '<$1>')}
                    </div>
                </div>
            `;
        }).join('');
    }

    function render() {
        const root = document.getElementById('onTapRoot');
        if (!root) return;

        const cfg = getSubCfg();
        const s = getSubState();
        const allMcqs = getDataset().mcqs || [];
        const answeredCount = Object.keys(s.answers).length;
        const correctCount = allMcqs.filter(m => s.answers[m.gid] === m.best_idx).length;

        const subjectTabsHtml = `
            <div class="mb-3">
                <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-1.5">Chọn môn ôn tập</div>
                <div class="grid grid-cols-2 gap-2">
                    ${Object.values(SUBJECTS).map(sub => {
                        const active = state.subject === sub.id;
                        const subData = getDataset(sub.id).mcqs || [];
                        const subState = state.subjects[sub.id] || blankSubjectState(sub.defaultLevel);
                        const subDone = Object.keys(subState.answers || {}).length;
                        return `
                            <button onclick="window.onTapSetSubject('${sub.id}')"
                                class="text-left p-3 rounded-2xl border-2 transition-all cursor-pointer ${active ? sub.activeCardClass : sub.idleCardClass}">
                                <div class="flex items-center justify-between gap-1.5 mb-1">
                                    <span class="w-7 h-7 rounded-xl flex items-center justify-center text-xs ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}">
                                        <i class="fa-solid ${sub.icon}"></i>
                                    </span>
                                    <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}">${sub.badge}</span>
                                </div>
                                <div class="text-xs sm:text-[13px] font-black leading-tight">${sub.label}</div>
                                <div class="text-[10px] font-semibold mt-0.5 ${active ? 'text-white/85' : 'text-slate-400'}">Đã làm ${subDone}/${subData.length}</div>
                            </button>
                        `;
                    }).join('')}
                </div>
            </div>
        `;

        const tabsHtml = cfg.tabs.map(t => {
            const cnt = t.id === 'wrong' ? s.wrongIds.length : t.count;
            const active = s.level === t.id;
            const wrongHighlight = t.id === 'wrong' && !active && cnt > 0
                ? 'bg-rose-50 text-rose-600 border-rose-200 hover:border-rose-300'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300';
            return `
                <button onclick="window.onTapSetLevel('${t.id}')"
                    class="whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${active ? 'bg-slate-900 text-white border-slate-900' : wrongHighlight}">
                    ${t.label} <span class="opacity-75">(${cnt})</span>
                </button>
            `;
        }).join('');

        let contentHtml = '';
        if (s.level === 'essays') {
            contentHtml = renderEssays();
        } else {
            const list = getList();
            if (s.currentIdx >= list.length) s.currentIdx = Math.max(0, list.length - 1);

            if (!list.length) {
                contentHtml = `
                    <div class="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500 font-medium leading-relaxed">
                        ${s.level === 'wrong'
                            ? 'Chưa có câu nào làm sai. Khi bạn chọn nhầm ở các nhóm, câu đó sẽ tự động lưu vào đây để ôn lại.'
                            : 'Chưa có câu nào trong mục này.'}
                    </div>
                `;
            } else {
                contentHtml = `
                    ${renderMcq(list[s.currentIdx], s.currentIdx, list.length)}
                    <div class="flex items-center gap-2.5 mt-3">
                        <button onclick="window.onTapPrev()" ${s.currentIdx === 0 ? 'disabled' : ''}
                            class="flex-1 py-2.5 rounded-xl font-bold text-xs border border-slate-200 bg-white text-slate-700 disabled:opacity-40 cursor-pointer">
                            ‹ Câu trước
                        </button>
                        <button onclick="window.onTapNext()" ${s.currentIdx >= list.length - 1 ? 'disabled' : ''}
                            class="flex-1 py-2.5 rounded-xl font-bold text-xs bg-slate-900 text-white disabled:opacity-40 cursor-pointer">
                            Câu tiếp ›
                        </button>
                    </div>
                `;
            }
        }

        root.innerHTML = `
            ${subjectTabsHtml}

            <!-- Chọn nhóm phân loại (1 hàng cuộn ngang gọn gàng) -->
            <div class="flex items-center gap-1.5 overflow-x-auto pb-2 mb-2 no-scrollbar">
                ${tabsHtml}
            </div>

            <!-- Thanh trạng thái & chế độ siêu gọn -->
            <div class="flex items-center justify-between gap-2 mb-3 px-1">
                <div class="text-[11px] font-semibold text-slate-500">
                    Đã làm <strong class="text-slate-800">${answeredCount}/${allMcqs.length}</strong>
                    ${answeredCount ? `· Đúng <strong class="text-emerald-600">${Math.round((correctCount / answeredCount) * 100)}%</strong>` : ''}
                    ${answeredCount ? `<button onclick="window.onTapResetProgress()" class="ml-1.5 text-slate-400 hover:text-rose-500 underline cursor-pointer">Làm lại</button>` : ''}
                </div>
                ${s.level !== 'essays' ? `
                    <div class="flex items-center gap-1.5">
                        <button onclick="window.onTapToggleShuffle()" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${s.shuffled ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200'}">
                            Trộn
                        </button>
                        <button onclick="window.onTapSetMode('${s.mode === 'quiz' ? 'study' : 'quiz'}')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${s.mode === 'study' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-slate-600 border-slate-200'}">
                            ${s.mode === 'study' ? 'Đang: Học thuộc' : 'Xem đáp án'}
                        </button>
                    </div>
                ` : ''}
            </div>

            ${contentHtml}
        `;
    }

    window.initOnTapView = function () { render(); };

    window.onTapSetSubject = function (sid) {
        if (!SUBJECTS[sid]) return;
        state.subject = sid;
        saveState();
        render();
    };

    window.onTapSetLevel = function (lvl) {
        const s = getSubState();
        s.level = lvl;
        s.currentIdx = 0;
        if (lvl === 'wrong') {
            s.wrongSessionIds = [...s.wrongIds];
            s.wrongAnswers = {};
        }
        saveState();
        render();
    };

    window.onTapSetMode = function (mode) {
        getSubState().mode = mode;
        render();
    };

    window.onTapToggleShuffle = function () {
        const s = getSubState();
        s.shuffled = !s.shuffled;
        if (s.shuffled) {
            const ids = (getDataset().mcqs || []).map(m => m.gid);
            for (let i = ids.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [ids[i], ids[j]] = [ids[j], ids[i]];
            }
            s.orderIds = ids;
        } else {
            s.orderIds = null;
        }
        s.currentIdx = 0;
        render();
    };

    window.onTapSelectOption = function (gid, chosenIdx) {
        const item = (getDataset().mcqs || []).find(m => m.gid === gid);
        if (!item) return;
        const s = getSubState();
        if (s.level === 'wrong') {
            s.wrongAnswers[gid] = chosenIdx;
        } else {
            s.answers[gid] = chosenIdx;
        }
        if (chosenIdx !== item.best_idx) {
            if (!s.wrongIds.includes(gid)) s.wrongIds.push(gid);
        } else {
            s.wrongIds = s.wrongIds.filter(id => id !== gid);
            if (s.level === 'wrong') s.answers[gid] = chosenIdx;
        }
        saveState();
        render();
    };

    window.onTapPrev = function () {
        const s = getSubState();
        if (s.currentIdx > 0) {
            s.currentIdx--;
            render();
        }
    };

    window.onTapNext = function () {
        const s = getSubState();
        const list = getList();
        if (s.currentIdx < list.length - 1) {
            s.currentIdx++;
            render();
        }
    };

    window.onTapResetProgress = function () {
        const s = getSubState();
        s.answers = {};
        s.wrongIds = [];
        s.wrongSessionIds = [];
        s.wrongAnswers = {};
        s.currentIdx = 0;
        saveState();
        render();
    };

    loadState();
})();
