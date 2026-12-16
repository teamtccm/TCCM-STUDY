// ==========================================
// TCCM-STUDY: CÔNG CỤ ÔN TẬP (MÔN CONTENT)
// 245 Trắc nghiệm (3 Mức độ) + 2 Tự luận hoàn thiện
// ==========================================
(function () {
    const STORAGE_KEY = 'tccm_ontap_state_v1';

    const LEVEL_META = {
        all: {
            id: 'all',
            label: 'Tất cả',
            short: '245 câu',
            desc: 'Toàn bộ 245 câu trắc nghiệm chuẩn gốc',
            badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
            activeClass: 'bg-slate-800 text-white border-slate-800 shadow-md'
        },
        easy: {
            id: 'easy',
            label: 'Mức 1 · Siêu dễ',
            short: '117 câu',
            desc: 'Nhìn phát biết hoặc chọn câu dài nhất',
            badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            activeClass: 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-200'
        },
        knowledge: {
            id: 'knowledge',
            label: 'Mức 2 · Kiến thức & Mẹo',
            short: '108 câu',
            desc: 'Cần nắm kiến thức nền & mẹo nhận biết',
            badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
            activeClass: 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-200'
        },
        trap: {
            id: 'trap',
            label: 'Mức 3 · Câu đánh lừa',
            short: '20 câu',
            desc: 'Câu bẫy phủ định, ngoại trừ, dễ mất điểm',
            badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
            activeClass: 'bg-rose-600 text-white border-rose-600 shadow-md shadow-rose-200'
        },
        wrong: {
            id: 'wrong',
            label: 'Ôn câu sai',
            short: '0 câu',
            desc: 'Các câu bạn đã chọn nhầm để ôn lại',
            badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
            activeClass: 'bg-amber-500 text-white border-amber-500 shadow-md shadow-amber-200'
        },
        essays: {
            id: 'essays',
            label: '2 Câu Tự Luận',
            short: 'Hoàn thiện',
            desc: '2 câu tự luận chuẩn học thuật đầy đủ ý',
            badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
            activeClass: 'bg-violet-600 text-white border-violet-600 shadow-md shadow-violet-200'
        }
    };

    let state = {
        level: 'easy', // default to Mức 1 so user sees 3 levels clearly
        mode: 'quiz',  // 'quiz' | 'study'
        layout: 'card', // 'card' | 'list'
        shuffled: false,
        search: '',
        currentIdx: 0,
        answers: {},    // { [gid]: chosenIdx }
        wrongIds: [],   // [gid, ...]
        essayDone: {},  // { [idx]: true }
        orderIds: null  // shuffled gid list when shuffled=true
    };

    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    state.answers = parsed.answers || {};
                    state.wrongIds = Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [];
                    state.essayDone = parsed.essayDone || {};
                    if (parsed.level && LEVEL_META[parsed.level]) state.level = parsed.level;
                }
            }
        } catch (e) {}
    }

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                level: state.level,
                answers: state.answers,
                wrongIds: state.wrongIds,
                essayDone: state.essayDone
            }));
        } catch (e) {}
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function escapeRegex(str) {
        return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function highlightText(text, keywords, variant) {
        let html = escapeHtml(text);
        if (!Array.isArray(keywords) || !keywords.length) return html;
        const markCls = variant === 'trap'
            ? 'bg-rose-200 text-rose-950 font-black px-1 rounded'
            : 'bg-amber-200/90 text-amber-950 font-extrabold px-1 rounded';

        // Sort longest first to avoid partial overlapping matches
        const sorted = [...new Set(keywords.filter(k => k && k.length >= 3))]
            .sort((a, b) => b.length - a.length);

        sorted.forEach(kw => {
            try {
                const re = new RegExp(`(${escapeRegex(escapeHtml(kw))})`, 'gi');
                // Only replace outside HTML tags
                html = html.replace(/(<[^>]+>)|([^<]+)/g, (m, tag, txt) => {
                    if (tag) return tag;
                    return txt.replace(re, `<mark class="${markCls}">$1</mark>`);
                });
            } catch (e) {}
        });
        return html;
    }

    function getFilteredMcqs() {
        const data = window.ON_TAP_DATA || { mcqs: [], essays: [] };
        let list = data.mcqs || [];
        if (state.level === 'easy' || state.level === 'knowledge' || state.level === 'trap') {
            list = list.filter(m => m.group === state.level);
        } else if (state.level === 'wrong') {
            const wrongSet = new Set(state.wrongIds);
            list = list.filter(m => wrongSet.has(m.gid));
        }

        const q = (state.search || '').trim().toLowerCase();
        if (q) {
            list = list.filter(m =>
                m.question.toLowerCase().includes(q) ||
                m.options.some(o => o.toLowerCase().includes(q)) ||
                (m.tip && m.tip.toLowerCase().includes(q))
            );
        }

        if (state.shuffled && Array.isArray(state.orderIds)) {
            const pos = new Map(state.orderIds.map((id, i) => [id, i]));
            list = [...list].sort((a, b) => (pos.get(a.gid) ?? 9999) - (pos.get(b.gid) ?? 9999));
        }
        return list;
    }

    function getQuestionBadges(item) {
        const badges = [];
        if (item.group === 'trap') {
            badges.push(`<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-rose-100 text-rose-700 border border-rose-300"><i class="fa-solid fa-triangle-exclamation text-[10px]"></i> CÂU ĐÁNH LỪA / BẪY</span>`);
        } else if (item.group === 'knowledge') {
            badges.push(`<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-indigo-100 text-indigo-700 border border-indigo-200"><i class="fa-solid fa-lightbulb text-[10px]"></i> MẸO NHẬN BIẾT</span>`);
        } else {
            if (item.is_clearly_longest) {
                badges.push(`<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-700 border border-emerald-200"><i class="fa-solid fa-bolt text-[10px]"></i> MẸO: CÂU DÀI NHẤT</span>`);
            } else {
                badges.push(`<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-teal-50 text-teal-700 border border-teal-200"><i class="fa-solid fa-check-double text-[10px]"></i> SIÊU DỄ NHỚ</span>`);
            }
        }
        if (state.wrongIds.includes(item.gid)) {
            badges.push(`<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">Đã từng sai</span>`);
        }
        return badges.join(' ');
    }

    function renderTipBox(item) {
        const kws = (item.highlight_keywords || []).slice(0, 5);
        const kwPills = kws.map(k =>
            `<span class="inline-block bg-amber-200/80 text-amber-950 font-black text-[11px] px-2 py-0.5 rounded-lg border border-amber-300">${escapeHtml(k)}</span>`
        ).join(' ');

        const isTrap = item.group === 'trap';
        const boxCls = isTrap
            ? 'bg-rose-50/90 border-rose-200 text-rose-950'
            : 'bg-amber-50/90 border-amber-200 text-amber-950';
        const titleTxt = isTrap ? 'Cảnh báo bẫy & Điểm cần nhớ' : 'Mẹo ghi nhớ nhanh';

        return `
            <div class="mt-3.5 rounded-2xl border p-3.5 ${boxCls} animate-[fadeIn_0.2s_ease-out]">
                <div class="flex items-center gap-2 font-black text-xs mb-1.5">
                    <i class="fa-solid ${isTrap ? 'fa-shield-halved text-rose-600' : 'fa-highlighter text-amber-600'}"></i>
                    <span>${titleTxt}</span>
                </div>
                <p class="text-xs leading-relaxed font-semibold mb-2">${highlightText(item.tip || '', kws, isTrap ? 'trap' : 'norm')}</p>
                <div class="text-[11px] font-bold opacity-85 mb-1">Đáp án chuẩn:</div>
                <div class="text-xs font-bold bg-white/85 rounded-xl p-2.5 border border-emerald-200 text-emerald-950 leading-relaxed mb-2">
                    ${highlightText(item.correct_answer, kws, 'norm')}
                </div>
                ${kws.length ? `<div class="flex flex-wrap items-center gap-1.5 pt-1"><span class="text-[10px] font-black uppercase tracking-wider opacity-70">Từ khóa:</span>${kwPills}</div>` : ''}
            </div>
        `;
    }

    function renderMcqCard(item, indexInList, totalInList, compactListMode) {
        const chosen = state.answers[item.gid];
        const revealed = state.mode === 'study' || chosen !== undefined;
        const letters = ['A', 'B', 'C', 'D'];
        const trapWords = ['KHÔNG PHẢI', 'KHÔNG', 'NGOẠI TRỪ', 'SAI', 'CHƯA ĐÚNG'];

        const qHtml = item.group === 'trap'
            ? highlightText(item.question, trapWords, 'trap')
            : escapeHtml(item.question);

        const optionsHtml = item.options.map((opt, idx) => {
            const isCorrect = idx === item.best_idx;
            const isChosen = chosen === idx;

            let btnCls = 'bg-slate-50 hover:bg-indigo-50/70 border-slate-200 text-slate-800';
            let badgeCls = 'bg-white border-slate-300 text-slate-600';
            let statusIcon = '';
            let optBodyHtml = escapeHtml(opt);

            if (revealed) {
                if (isCorrect) {
                    btnCls = 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-2 ring-emerald-200 shadow-sm';
                    badgeCls = 'bg-emerald-600 border-emerald-600 text-white';
                    statusIcon = `<i class="fa-solid fa-circle-check text-emerald-600 text-base shrink-0"></i>`;
                    optBodyHtml = highlightText(opt, item.highlight_keywords || [], 'norm');
                } else if (isChosen && !isCorrect) {
                    btnCls = 'bg-rose-50 border-rose-400 text-rose-900 ring-1 ring-rose-200';
                    badgeCls = 'bg-rose-600 border-rose-600 text-white';
                    statusIcon = `<i class="fa-solid fa-circle-xmark text-rose-600 text-base shrink-0"></i>`;
                } else {
                    btnCls = 'bg-slate-50/60 border-slate-200/80 text-slate-400 opacity-75';
                    badgeCls = 'bg-slate-100 border-slate-200 text-slate-400';
                }
            }

            const disabledAttr = (state.mode === 'study' || chosen !== undefined) ? 'disabled' : '';
            const cursorCls = disabledAttr ? 'cursor-default' : 'cursor-pointer active:scale-[0.99]';

            return `
                <button ${disabledAttr}
                    onclick="window.onTapSelectOption(${item.gid}, ${idx})"
                    class="w-full text-left flex items-start gap-3 p-3 rounded-xl border-2 transition-all ${btnCls} ${cursorCls}">
                    <span class="w-7 h-7 rounded-lg border flex items-center justify-center font-black text-xs shrink-0 mt-0.5 ${badgeCls}">${letters[idx] || idx + 1}</span>
                    <span class="flex-1 text-[13px] font-semibold leading-relaxed">${optBodyHtml}</span>
                    ${statusIcon}
                </button>
            `;
        }).join('');

        return `
            <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 ${compactListMode ? 'mb-3.5' : ''}">
                <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <span class="px-2.5 py-0.5 rounded-lg bg-slate-800 text-white text-[11px] font-black">Câu ${indexInList + 1}/${totalInList}</span>
                        <span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-500 text-[10px] font-bold">#${item.gid} · ${escapeHtml(item.video)}</span>
                        ${getQuestionBadges(item)}
                    </div>
                    ${chosen !== undefined && state.mode === 'quiz' ? `
                        <button onclick="window.onTapRetryOne(${item.gid})" class="text-[11px] font-bold text-slate-500 hover:text-indigo-600 px-2 py-1 rounded-lg hover:bg-slate-100 transition cursor-pointer">
                            <i class="fa-solid fa-rotate-left mr-1"></i>Làm lại câu này
                        </button>
                    ` : ''}
                </div>

                <div class="text-[15px] font-extrabold text-slate-900 leading-snug mb-3.5">
                    ${qHtml}
                </div>

                <div class="space-y-2">
                    ${optionsHtml}
                </div>

                ${revealed ? renderTipBox(item) : ''}
            </div>
        `;
    }

    function renderEssaysView() {
        const essays = (window.ON_TAP_DATA && window.ON_TAP_DATA.essays) || [];
        const essayKws = ['Middle of Funnel', 'MOFU', 'giật tít', 'niềm tin', 'chuyển đổi', 'TOFU', 'BOFU', 'phễu', 'AIDA', 'USP', 'CTA', 'khách hàng mục tiêu', 'nỗi đau'];

        return essays.map(e => {
            const done = !!state.essayDone[e.idx];
            const formattedAns = escapeHtml(e.model_answer || '')
                .replace(/\n/g, '<br>')
                .replace(/(^|<br>)(\d+\.\s+[^:<]+:)/g, '$1<strong class="text-indigo-800 block mt-2 mb-0.5">$2</strong>');

            return `
                <div class="bg-white rounded-2xl border ${done ? 'border-emerald-300 ring-1 ring-emerald-200' : 'border-violet-200'} shadow-sm p-4 mb-4">
                    <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div class="flex items-center gap-2">
                            <span class="px-2.5 py-1 rounded-lg bg-violet-600 text-white text-xs font-black">TỰ LUẬN ${e.idx}/2</span>
                            <span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-500 text-[10px] font-bold">${escapeHtml(e.video)} · Câu ${escapeHtml(e.q_num)}</span>
                        </div>
                        <button onclick="window.onTapToggleEssayDone(${e.idx})"
                            class="px-3 py-1 rounded-xl text-xs font-extrabold border transition cursor-pointer ${done ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-600 border-slate-300 hover:border-emerald-500'}">
                            <i class="fa-solid ${done ? 'fa-check' : 'fa-bookmark'} mr-1"></i>${done ? 'Đã thuộc' : 'Đánh dấu đã thuộc'}
                        </button>
                    </div>

                    <div class="text-[15px] font-extrabold text-slate-900 leading-snug mb-3 p-3 rounded-xl bg-violet-50/70 border border-violet-100">
                        ${escapeHtml(e.question)}
                    </div>

                    <div class="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-800 leading-relaxed">
                        <div class="flex items-center gap-1.5 font-black text-violet-700 mb-2 text-xs uppercase tracking-wide">
                            <i class="fa-solid fa-award"></i> Bài làm hoàn thiện chuẩn học thuật (Đã bôi ý chính)
                        </div>
                        <div class="space-y-1">${highlightText(formattedAns, essayKws, 'norm').replace(/&lt;br&gt;/g, '<br>').replace(/&lt;(\/?strong[^&]*)&gt;/g, '<$1>')}</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    function render() {
        const root = document.getElementById('onTapRoot');
        if (!root) return;

        const data = window.ON_TAP_DATA || { mcqs: [], essays: [] };
        const allMcqs = data.mcqs || [];
        const totalAnswered = Object.keys(state.answers).length;
        const totalCorrect = allMcqs.filter(m => state.answers[m.gid] === m.best_idx).length;
        const accuracy = totalAnswered ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

        LEVEL_META.wrong.short = `${state.wrongIds.length} câu`;

        const levelTabs = ['easy', 'knowledge', 'trap', 'all', 'wrong', 'essays'].map(id => {
            const meta = LEVEL_META[id];
            const active = state.level === id;
            return `
                <button onclick="window.onTapSetLevel('${id}')"
                    class="text-left px-3 py-2 rounded-xl border transition-all cursor-pointer ${active ? meta.activeClass : meta.badgeClass + ' hover:brightness-95'}">
                    <div class="font-black text-xs leading-tight">${meta.label}</div>
                    <div class="text-[10px] font-bold opacity-85 mt-0.5">${meta.short}</div>
                </button>
            `;
        }).join('');

        let bodyHtml = '';
        if (state.level === 'essays') {
            bodyHtml = renderEssaysView();
        } else {
            const list = getFilteredMcqs();
            if (state.currentIdx >= list.length) state.currentIdx = Math.max(0, list.length - 1);

            if (!list.length) {
                bodyHtml = `
                    <div class="bg-white rounded-2xl border border-slate-200 p-8 text-center">
                        <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3 text-xl">
                            <i class="fa-solid ${state.level === 'wrong' ? 'fa-face-smile-beam text-emerald-500' : 'fa-magnifying-glass'}"></i>
                        </div>
                        <div class="font-black text-sm text-slate-800 mb-1">
                            ${state.level === 'wrong' ? 'Tuyệt vời! Hiện không có câu nào làm sai.' : 'Không tìm thấy câu hỏi phù hợp.'}
                        </div>
                        <p class="text-xs text-slate-500">Hãy chọn mức độ khác hoặc xóa từ khóa tìm kiếm.</p>
                    </div>
                `;
            } else if (state.layout === 'list') {
                bodyHtml = list.map((item, idx) => renderMcqCard(item, idx, list.length, true)).join('');
            } else {
                const currentItem = list[state.currentIdx];
                const dotsHtml = list.map((m, idx) => {
                    const ans = state.answers[m.gid];
                    let cls = 'bg-slate-100 text-slate-600 border-slate-200';
                    if (ans !== undefined) {
                        cls = ans === m.best_idx
                            ? 'bg-emerald-500 text-white border-emerald-600'
                            : 'bg-rose-500 text-white border-rose-600';
                    }
                    if (idx === state.currentIdx) cls += ' ring-2 ring-indigo-500 ring-offset-1 font-black';
                    return `<button onclick="window.onTapJump(${idx})" class="h-7 min-w-[28px] px-1 rounded-lg border text-[10px] font-bold cursor-pointer transition ${cls}">${idx + 1}</button>`;
                }).join('');

                bodyHtml = `
                    ${renderMcqCard(currentItem, state.currentIdx, list.length, false)}

                    <div class="flex items-center justify-between gap-2 mt-3">
                        <button onclick="window.onTapPrev()" ${state.currentIdx === 0 ? 'disabled' : ''}
                            class="flex-1 py-2.5 px-4 rounded-xl font-extrabold text-xs border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer transition">
                            <i class="fa-solid fa-arrow-left mr-1.5"></i>Câu trước
                        </button>
                        <button onclick="window.onTapNext()" ${state.currentIdx >= list.length - 1 ? 'disabled' : ''}
                            class="flex-1 py-2.5 px-4 rounded-xl font-extrabold text-xs bg-indigo-600 text-white hover:bg-indigo-700 shadow-md shadow-indigo-200 disabled:opacity-40 cursor-pointer transition">
                            Câu tiếp theo<i class="fa-solid fa-arrow-right ml-1.5"></i>
                        </button>
                    </div>

                    <details class="mt-3 bg-white rounded-2xl border border-slate-200 p-3">
                        <summary class="text-xs font-black text-slate-700 cursor-pointer select-none flex items-center justify-between">
                            <span><i class="fa-solid fa-grip text-indigo-500 mr-1.5"></i>Bảng nhảy nhanh (${list.length} câu)</span>
                            <span class="text-[10px] font-bold text-slate-400">Bấm để mở</span>
                        </summary>
                        <div class="grid grid-cols-8 sm:grid-cols-10 gap-1.5 mt-3 max-h-48 overflow-y-auto p-0.5">
                            ${dotsHtml}
                        </div>
                    </details>
                `;
            }
        }

        const currentMeta = LEVEL_META[state.level];

        root.innerHTML = `
            <!-- Thống kê nhanh -->
            <div class="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-700 rounded-2xl p-3.5 text-white shadow-lg shadow-teal-200/50 mb-3.5">
                <div class="flex items-center justify-between gap-3">
                    <div>
                        <div class="text-[11px] font-bold text-emerald-100 uppercase tracking-wider">Tiến độ ôn tập</div>
                        <div class="text-lg font-black">${totalAnswered}/${allMcqs.length} câu <span class="text-xs font-bold text-emerald-100">· Đúng ${accuracy}%</span></div>
                    </div>
                    <div class="flex items-center gap-1.5">
                        <button onclick="window.onTapResetProgress()" class="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-[11px] font-extrabold transition cursor-pointer" title="Làm lại từ đầu">
                            <i class="fa-solid fa-arrows-rotate mr-1"></i>Đặt lại
                        </button>
                    </div>
                </div>
                <div class="w-full h-2 bg-black/20 rounded-full overflow-hidden mt-2">
                    <div class="h-full bg-amber-300 rounded-full transition-all duration-300" style="width:${allMcqs.length ? Math.round((totalAnswered / allMcqs.length) * 100) : 0}%"></div>
                </div>
            </div>

            <!-- Chọn 3 Mức Độ + Tự Luận -->
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
                ${levelTabs}
            </div>

            ${state.level !== 'essays' ? `
                <!-- Thanh công cụ chế độ học & tìm kiếm -->
                <div class="bg-white rounded-2xl border border-slate-200 p-3 mb-3.5 space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="text-[11px] font-bold text-slate-500">
                            <i class="fa-solid fa-layer-group text-teal-600 mr-1"></i>${currentMeta.desc}
                        </div>
                        <div class="flex items-center gap-1.5">
                            <button onclick="window.onTapSetMode('quiz')" class="px-2.5 py-1 rounded-lg text-[11px] font-extrabold border cursor-pointer transition ${state.mode === 'quiz' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-600 border-slate-200'}">
                                Làm trắc nghiệm
                            </button>
                            <button onclick="window.onTapSetMode('study')" class="px-2.5 py-1 rounded-lg text-[11px] font-extrabold border cursor-pointer transition ${state.mode === 'study' ? 'bg-amber-500 text-white border-amber-500' : 'bg-slate-50 text-slate-600 border-slate-200'}">
                                <i class="fa-solid fa-highlighter mr-1"></i>Học thuộc
                            </button>
                        </div>
                    </div>

                    <div class="flex flex-wrap items-center gap-2">
                        <div class="relative flex-1 min-w-[160px]">
                            <i class="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                            <input type="text" value="${escapeHtml(state.search)}" oninput="window.onTapSearch(this.value)"
                                placeholder="Tìm câu hỏi, từ khóa..."
                                class="w-full pl-8 pr-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500">
                        </div>
                        <button onclick="window.onTapToggleShuffle()" class="px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border cursor-pointer transition ${state.shuffled ? 'bg-teal-600 text-white border-teal-600' : 'bg-slate-50 text-slate-600 border-slate-200'}">
                            <i class="fa-solid fa-shuffle mr-1"></i>Trộn
                        </button>
                        <button onclick="window.onTapToggleLayout()" class="px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border cursor-pointer transition bg-slate-50 text-slate-600 border-slate-200 hover:border-teal-400">
                            <i class="fa-solid ${state.layout === 'card' ? 'fa-list' : 'fa-clone'} mr-1"></i>${state.layout === 'card' ? 'Xem danh sách' : 'Xem từng câu'}
                        </button>
                    </div>
                </div>
            ` : ''}

            ${bodyHtml}
        `;
    }

    // Global handlers
    window.initOnTapView = function () {
        render();
    };

    window.onTapSetLevel = function (lvl) {
        state.level = lvl;
        state.currentIdx = 0;
        saveState();
        render();
    };

    window.onTapSetMode = function (mode) {
        state.mode = mode;
        render();
    };

    window.onTapToggleLayout = function () {
        state.layout = state.layout === 'card' ? 'list' : 'card';
        render();
    };

    window.onTapToggleShuffle = function () {
        state.shuffled = !state.shuffled;
        if (state.shuffled) {
            const ids = ((window.ON_TAP_DATA && window.ON_TAP_DATA.mcqs) || []).map(m => m.gid);
            for (let i = ids.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [ids[i], ids[j]] = [ids[j], ids[i]];
            }
            state.orderIds = ids;
        } else {
            state.orderIds = null;
        }
        state.currentIdx = 0;
        render();
    };

    window.onTapSearch = function (val) {
        state.search = val;
        state.currentIdx = 0;
        render();
    };

    window.onTapSelectOption = function (gid, chosenIdx) {
        const item = ((window.ON_TAP_DATA && window.ON_TAP_DATA.mcqs) || []).find(m => m.gid === gid);
        if (!item) return;
        state.answers[gid] = chosenIdx;
        if (chosenIdx !== item.best_idx) {
            if (!state.wrongIds.includes(gid)) state.wrongIds.push(gid);
        } else {
            state.wrongIds = state.wrongIds.filter(id => id !== gid);
        }
        saveState();
        render();
    };

    window.onTapRetryOne = function (gid) {
        delete state.answers[gid];
        saveState();
        render();
    };

    window.onTapJump = function (idx) {
        state.currentIdx = idx;
        render();
    };

    window.onTapPrev = function () {
        if (state.currentIdx > 0) {
            state.currentIdx--;
            render();
        }
    };

    window.onTapNext = function () {
        const list = getFilteredMcqs();
        if (state.currentIdx < list.length - 1) {
            state.currentIdx++;
            render();
        }
    };

    window.onTapToggleEssayDone = function (idx) {
        state.essayDone[idx] = !state.essayDone[idx];
        saveState();
        render();
    };

    window.onTapResetProgress = function () {
        state.answers = {};
        state.wrongIds = [];
        state.essayDone = {};
        state.currentIdx = 0;
        saveState();
        render();
    };

    loadState();
})();
