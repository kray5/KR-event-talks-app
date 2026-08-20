/**
 * BigQuery Release Notes & X/Twitter Broadcaster
 * Vanilla JavaScript Frontend Application
 */

(function () {
    'use strict';

    // Application State
    const state = {
        feedData: null,
        entries: [],
        filteredEntries: [],
        activeCategory: 'all',
        searchQuery: '',
        sortBy: 'newest',
        isLoading: false,
        lastSelectedContext: {
            text: '',
            date: '',
            category: 'Feature',
            url: ''
        }
    };

    // DOM Elements
    const elements = {
        refreshBtn: document.getElementById('refreshBtn'),
        refreshSpinner: document.getElementById('refreshSpinner'),
        refreshBtnText: document.getElementById('refreshBtnText'),
        lastSyncedTime: document.getElementById('lastSyncedTime'),
        themeToggle: document.getElementById('themeToggle'),
        searchInput: document.getElementById('searchInput'),
        clearSearchBtn: document.getElementById('clearSearchBtn'),
        sortSelect: document.getElementById('sortSelect'),
        filterChipsContainer: document.getElementById('filterChipsContainer'),
        feedEntriesContainer: document.getElementById('feedEntriesContainer'),
        emptyState: document.getElementById('emptyState'),
        resetFiltersBtn: document.getElementById('resetFiltersBtn'),
        resultsCount: document.getElementById('resultsCount'),
        expandAllBtn: document.getElementById('expandAllBtn'),
        collapseAllBtn: document.getElementById('collapseAllBtn'),
        backToTopBtn: document.getElementById('backToTopBtn'),
        toastContainer: document.getElementById('toastContainer'),

        // Stats
        statTotalUpdates: document.getElementById('statTotalUpdates'),
        statFeatures: document.getElementById('statFeatures'),
        statAnnouncements: document.getElementById('statAnnouncements'),
        statLatestDate: document.getElementById('statLatestDate'),

        // Selection Tooltip
        selectionTooltip: document.getElementById('selectionTooltip'),
        tweetSelectionBtn: document.getElementById('tweetSelectionBtn'),

        // Tweet Modal
        tweetModal: document.getElementById('tweetModal'),
        modalTitle: document.getElementById('modalTitle'),
        modalSourceBadge: document.getElementById('modalSourceBadge'),
        modalSourceDate: document.getElementById('modalSourceDate'),
        tweetTextArea: document.getElementById('tweetTextArea'),
        hashtagPillsContainer: document.getElementById('hashtagPillsContainer'),
        charCountText: document.getElementById('charCountText'),
        charWarning: document.getElementById('charWarning'),
        closeModalBtn: document.getElementById('closeModalBtn'),
        copyTweetBtn: document.getElementById('copyTweetBtn'),
        publishTweetBtn: document.getElementById('publishTweetBtn')
    };

    // =========================================================================
    // Initialization & Event Listeners
    // =========================================================================
    function init() {
        initTheme();
        bindEvents();
        loadReleaseNotes(false);
    }

    function bindEvents() {
        // Refresh Button
        elements.refreshBtn.addEventListener('click', () => {
            loadReleaseNotes(true);
        });

        // Theme Toggle
        elements.themeToggle.addEventListener('click', toggleTheme);

        // Search Input
        elements.searchInput.addEventListener('input', handleSearchInput);
        elements.clearSearchBtn.addEventListener('click', clearSearch);

        // Sort Select
        elements.sortSelect.addEventListener('change', (e) => {
            state.sortBy = e.target.value;
            applyFiltersAndRender();
        });

        // Category Filter Chips
        elements.filterChipsContainer.addEventListener('click', handleCategoryChipClick);

        // Reset Filters Button
        elements.resetFiltersBtn.addEventListener('click', resetAllFilters);

        // Expand / Collapse All
        elements.expandAllBtn.addEventListener('click', () => setAllCardsCollapsed(false));
        elements.collapseAllBtn.addEventListener('click', () => setAllCardsCollapsed(true));

        // Text Selection Listener
        document.addEventListener('mouseup', handleTextSelection);
        document.addEventListener('selectionchange', handleSelectionChange);
        elements.tweetSelectionBtn.addEventListener('click', handleTweetSelectionClick);

        // Modal Events
        elements.closeModalBtn.addEventListener('click', closeTweetModal);
        elements.tweetModal.addEventListener('click', (e) => {
            if (e.target === elements.tweetModal) closeTweetModal();
        });
        elements.tweetTextArea.addEventListener('input', updateCharCount);
        elements.hashtagPillsContainer.addEventListener('click', handleHashtagToggle);
        elements.copyTweetBtn.addEventListener('click', handleCopyTweet);
        elements.publishTweetBtn.addEventListener('click', handlePublishTweet);

        // Keyboard Shortcuts
        document.addEventListener('keydown', handleKeyboardShortcuts);

        // Scroll listener for back-to-top button
        window.addEventListener('scroll', handleScroll);
        elements.backToTopBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    // =========================================================================
    // Data Fetching & Refresh Logic
    // =========================================================================
    async function loadReleaseNotes(forceRefresh = false) {
        if (state.isLoading) return;
        state.isLoading = true;

        // Start spinner animation
        elements.refreshSpinner.classList.add('spinning');
        elements.refreshBtnText.textContent = forceRefresh ? 'Refreshing...' : 'Fetching...';
        elements.refreshBtn.disabled = true;

        try {
            const url = forceRefresh ? '/api/release-notes?refresh=true' : '/api/release-notes';
            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error(`HTTP Error ${response.status}`);
            }

            const resData = await response.json();
            if (!resData.success || !resData.data) {
                throw new Error(resData.error || 'Invalid feed data received');
            }

            state.feedData = resData.data;
            state.entries = resData.data.entries || [];

            updateStats(resData.data);
            updateSyncTime(resData.cached_at || resData.data.feed_updated);
            applyFiltersAndRender();

            if (forceRefresh) {
                showToast('Release notes successfully refreshed!', 'success');
            }
        } catch (error) {
            console.error('Error fetching release notes:', error);
            showToast(`Could not refresh notes: ${error.message}`, 'error');
            if (state.entries.length === 0) {
                renderErrorState(error.message);
            }
        } finally {
            state.isLoading = false;
            elements.refreshSpinner.classList.remove('spinning');
            elements.refreshBtnText.textContent = 'Refresh Feed';
            elements.refreshBtn.disabled = false;
        }
    }

    function updateStats(data) {
        elements.statTotalUpdates.textContent = data.total_entries || '0';
        
        let featureCount = 0;
        let announcementCount = 0;
        
        data.entries.forEach(entry => {
            entry.sections.forEach(sec => {
                const cat = (sec.category || '').toLowerCase();
                if (cat.includes('feature')) featureCount++;
                else if (cat.includes('announcement')) announcementCount++;
            });
        });

        elements.statFeatures.textContent = featureCount;
        elements.statAnnouncements.textContent = announcementCount;

        if (data.entries.length > 0) {
            elements.statLatestDate.textContent = data.entries[0].title;
        } else {
            elements.statLatestDate.textContent = '-';
        }
    }

    function updateSyncTime(isoString) {
        if (!isoString) {
            elements.lastSyncedTime.textContent = 'Just now';
            return;
        }
        try {
            const date = new Date(isoString);
            elements.lastSyncedTime.textContent = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        } catch (e) {
            elements.lastSyncedTime.textContent = 'Just now';
        }
    }

    // =========================================================================
    // Filtering, Search & Rendering
    // =========================================================================
    function handleSearchInput(e) {
        state.searchQuery = e.target.value.trim().toLowerCase();
        elements.clearSearchBtn.style.display = state.searchQuery ? 'block' : 'none';
        applyFiltersAndRender();
    }

    function clearSearch() {
        elements.searchInput.value = '';
        state.searchQuery = '';
        elements.clearSearchBtn.style.display = 'none';
        applyFiltersAndRender();
        elements.searchInput.focus();
    }

    function handleCategoryChipClick(e) {
        const chip = e.target.closest('.chip');
        if (!chip) return;

        elements.filterChipsContainer.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');

        state.activeCategory = chip.dataset.category || 'all';
        applyFiltersAndRender();
    }

    function resetAllFilters() {
        elements.searchInput.value = '';
        state.searchQuery = '';
        elements.clearSearchBtn.style.display = 'none';
        state.activeCategory = 'all';
        elements.filterChipsContainer.querySelectorAll('.chip').forEach(c => {
            c.classList.toggle('active', c.dataset.category === 'all');
        });
        state.sortBy = 'newest';
        elements.sortSelect.value = 'newest';
        applyFiltersAndRender();
    }

    function applyFiltersAndRender() {
        let filtered = state.entries.slice();

        // 1. Filter by category
        if (state.activeCategory !== 'all') {
            filtered = filtered.filter(entry => {
                return entry.sections.some(sec => {
                    const secCat = (sec.category || '').toLowerCase();
                    const targetCat = state.activeCategory.toLowerCase();
                    if (targetCat === 'ga') {
                        return sec.stage === 'GA' || sec.plain_text.includes('generally available');
                    }
                    if (targetCat === 'preview') {
                        return sec.stage === 'Preview' || sec.plain_text.toLowerCase().includes('preview');
                    }
                    return secCat.includes(targetCat);
                });
            });
        }

        // 2. Filter by search query
        if (state.searchQuery) {
            filtered = filtered.filter(entry => {
                const titleMatch = entry.title.toLowerCase().includes(state.searchQuery);
                const textMatch = entry.plain_text.toLowerCase().includes(state.searchQuery);
                return titleMatch || textMatch;
            });
        }

        // 3. Sort
        if (state.sortBy === 'oldest') {
            filtered.reverse();
        }

        state.filteredEntries = filtered;
        renderFeedEntries(filtered);
    }

    function renderFeedEntries(entries) {
        if (!entries || entries.length === 0) {
            elements.feedEntriesContainer.innerHTML = '';
            elements.emptyState.style.display = 'block';
            elements.resultsCount.textContent = '0 updates found';
            return;
        }

        elements.emptyState.style.display = 'none';
        elements.resultsCount.textContent = `Showing ${entries.length} release ${entries.length === 1 ? 'date' : 'dates'}`;

        const html = entries.map((entry, index) => createCardHtml(entry, index)).join('');
        elements.feedEntriesContainer.innerHTML = html;

        // Attach event listeners for card actions
        attachCardEventListeners();
    }

    function createCardHtml(entry, index) {
        const primaryCat = entry.primary_category || 'Feature';
        const link = entry.link || 'https://docs.cloud.google.com/bigquery/docs/release-notes';

        const sectionsHtml = entry.sections.map((sec, secIdx) => {
            const stageBadge = sec.stage ? `<span class="category-tag ${sec.stage}">${sec.stage}</span>` : '';
            return `
                <div class="section-item" data-sec-idx="${secIdx}">
                    <div class="section-header-mini">
                        <span class="category-tag ${sec.category}">${escapeHtml(sec.category)}</span>
                        ${stageBadge}
                    </div>
                    <div class="section-content">
                        ${sec.html}
                    </div>
                    <div class="section-actions">
                        <button class="mini-tweet-btn" data-entry-idx="${index}" data-sec-idx="${secIdx}" title="Tweet this specific update">
                            <svg class="x-logo-sm" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                            </svg>
                            <span>Tweet Update</span>
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        return `
            <article class="release-card" data-entry-id="${escapeHtml(entry.id)}" data-entry-idx="${index}">
                <div class="card-header" data-action="toggle-card">
                    <div class="card-header-left">
                        <span class="date-badge">${escapeHtml(entry.title)}</span>
                        <span class="category-tag ${primaryCat}">${escapeHtml(primaryCat)}</span>
                        ${entry.sections.length > 1 ? `<span class="badge" style="background-color: var(--bg-subtle); color: var(--text-secondary);">${entry.sections.length} updates</span>` : ''}
                    </div>
                    <div class="card-header-actions">
                        <button class="card-action-btn tweet-card-btn" data-action="tweet-card" data-entry-idx="${index}" title="Share this release update on X / Twitter">
                            <svg class="x-logo-sm" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                            </svg>
                            <span>Tweet</span>
                        </button>
                        <a href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer" class="card-action-btn" title="Open official documentation" onclick="event.stopPropagation();">
                            <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                                <polyline points="15 3 21 3 21 9"></polyline>
                                <line x1="10" y1="14" x2="21" y2="3"></line>
                            </svg>
                        </a>
                        <svg class="chevron-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="6 9 12 15 18 9"></polyline>
                        </svg>
                    </div>
                </div>
                <div class="card-body">
                    ${sectionsHtml}
                </div>
            </article>
        `;
    }

    function attachCardEventListeners() {
        const cards = elements.feedEntriesContainer.querySelectorAll('.release-card');
        
        cards.forEach(card => {
            const header = card.querySelector('.card-header');
            const tweetBtn = card.querySelector('.tweet-card-btn');
            const miniTweetBtns = card.querySelectorAll('.mini-tweet-btn');
            const entryIdx = parseInt(card.dataset.entryIdx, 10);
            const entry = state.filteredEntries[entryIdx];

            // Toggle collapse when clicking card header (excluding buttons)
            header.addEventListener('click', (e) => {
                if (e.target.closest('button') || e.target.closest('a')) return;
                card.classList.toggle('collapsed');
            });

            // Card-level tweet button
            if (tweetBtn && entry) {
                tweetBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    openTweetComposer({
                        text: entry.plain_text,
                        date: entry.title,
                        category: entry.primary_category,
                        url: entry.link
                    });
                });
            }

            // Section-level mini tweet buttons
            miniTweetBtns.forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const secIdx = parseInt(btn.dataset.secIdx, 10);
                    if (entry && entry.sections && entry.sections[secIdx]) {
                        const sec = entry.sections[secIdx];
                        openTweetComposer({
                            text: sec.plain_text,
                            date: entry.title,
                            category: sec.category,
                            url: entry.link
                        });
                    }
                });
            });
        });
    }

    function setAllCardsCollapsed(collapsed) {
        const cards = elements.feedEntriesContainer.querySelectorAll('.release-card');
        cards.forEach(card => {
            card.classList.toggle('collapsed', collapsed);
        });
    }

    function renderErrorState(message) {
        elements.feedEntriesContainer.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">⚠️</div>
                <h3 class="empty-title">Failed to load release notes</h3>
                <p class="empty-desc">${escapeHtml(message)}</p>
                <button class="btn btn-primary" onclick="window.location.reload();">Retry</button>
            </div>
        `;
    }

    // =========================================================================
    // Text Selection & Floating Tooltip
    // =========================================================================
    let selectionTimeout = null;

    function handleSelectionChange() {
        clearTimeout(selectionTimeout);
        selectionTimeout = setTimeout(() => {
            const selection = window.getSelection();
            if (!selection || selection.isCollapsed) {
                hideSelectionTooltip();
            }
        }, 150);
    }

    function handleTextSelection(e) {
        // If clicking inside the tooltip or modal, do not hide
        if (e.target.closest('#selectionTooltip') || e.target.closest('#tweetModal')) {
            return;
        }

        const selection = window.getSelection();
        const selectedText = selection ? selection.toString().trim() : '';

        if (selectedText && selectedText.length > 5) {
            // Check if selection is within feed container
            const range = selection.getRangeAt(0);
            const commonAncestor = range.commonAncestorContainer;
            const card = commonAncestor.nodeType === 1 ? commonAncestor.closest('.release-card') : commonAncestor.parentElement.closest('.release-card');

            if (card) {
                const rect = range.getBoundingClientRect();
                const entryIdx = parseInt(card.dataset.entryIdx, 10);
                const entry = state.filteredEntries[entryIdx];

                state.lastSelectedContext = {
                    text: selectedText,
                    date: entry ? entry.title : '',
                    category: entry ? entry.primary_category : 'Feature',
                    url: entry ? entry.link : ''
                };

                // Position tooltip above selected range
                const tooltipX = rect.left + (rect.width / 2) + window.scrollX;
                const tooltipY = rect.top + window.scrollY;

                elements.selectionTooltip.style.left = `${tooltipX}px`;
                elements.selectionTooltip.style.top = `${tooltipY}px`;
                elements.selectionTooltip.style.display = 'block';
                return;
            }
        }

        hideSelectionTooltip();
    }

    function hideSelectionTooltip() {
        elements.selectionTooltip.style.display = 'none';
    }

    function handleTweetSelectionClick(e) {
        e.stopPropagation();
        hideSelectionTooltip();
        openTweetComposer(state.lastSelectedContext);
    }

    // =========================================================================
    // Tweet Composer Modal & Twitter Web Intent
    // =========================================================================
    function openTweetComposer({ text, date, category, url }) {
        elements.modalSourceBadge.textContent = category || 'Update';
        elements.modalSourceBadge.className = `source-badge category-tag ${category || 'Feature'}`;
        elements.modalSourceDate.textContent = date || '';

        // Formulate smart default tweet content
        let cleanSnippet = (text || '').trim();
        // Truncate snippet gracefully if too long
        if (cleanSnippet.length > 180) {
            cleanSnippet = cleanSnippet.substring(0, 175) + '...';
        }

        const activeHashtags = getActiveHashtags();
        const hashtagsString = activeHashtags.length > 0 ? '\n\n' + activeHashtags.join(' ') : '';
        const linkString = url ? `\n🔗 ${url}` : '';

        const initialTweet = `🚀 BigQuery ${category || 'Update'} (${date || 'Recent'}):\n"${cleanSnippet}"${linkString}${hashtagsString}`;

        elements.tweetTextArea.value = initialTweet;
        updateCharCount();

        elements.tweetModal.style.display = 'flex';
        elements.tweetTextArea.focus();
    }

    function closeTweetModal() {
        elements.tweetModal.style.display = 'none';
    }

    function getActiveHashtags() {
        const activePills = elements.hashtagPillsContainer.querySelectorAll('.hashtag-pill.active');
        return Array.from(activePills).map(pill => pill.dataset.tag);
    }

    function handleHashtagToggle(e) {
        const pill = e.target.closest('.hashtag-pill');
        if (!pill) return;

        pill.classList.toggle('active');
        const tag = pill.dataset.tag;
        let currentText = elements.tweetTextArea.value;

        if (pill.classList.contains('active')) {
            if (!currentText.includes(tag)) {
                currentText = currentText.trim() + ' ' + tag;
            }
        } else {
            currentText = currentText.replace(new RegExp(`\\s*${tag}`, 'g'), '').trim();
        }

        elements.tweetTextArea.value = currentText;
        updateCharCount();
    }

    function updateCharCount() {
        const text = elements.tweetTextArea.value;
        // In Twitter/X, URLs count as fixed 23 characters
        const urlRegex = /https?:\/\/[^\s]+/g;
        const textWithoutUrls = text.replace(urlRegex, '');
        const urlMatches = text.match(urlRegex) || [];
        const effectiveLength = textWithoutUrls.length + (urlMatches.length * 23);

        const remaining = 280 - effectiveLength;
        elements.charCountText.textContent = remaining;

        if (remaining < 0) {
            elements.charCountText.classList.add('overflow');
            elements.charWarning.style.display = 'inline';
            elements.publishTweetBtn.disabled = true;
            elements.publishTweetBtn.style.opacity = '0.5';
        } else {
            elements.charCountText.classList.remove('overflow');
            elements.charWarning.style.display = 'none';
            elements.publishTweetBtn.disabled = false;
            elements.publishTweetBtn.style.opacity = '1';
        }
    }

    function handleCopyTweet() {
        const text = elements.tweetTextArea.value;
        if (!navigator.clipboard) {
            fallbackCopyText(text);
            return;
        }

        navigator.clipboard.writeText(text).then(() => {
            showToast('Tweet content copied to clipboard! 📋', 'success');
        }).catch(err => {
            fallbackCopyText(text);
        });
    }

    function fallbackCopyText(text) {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
            showToast('Tweet content copied to clipboard! 📋', 'success');
        } catch (err) {
            showToast('Could not copy to clipboard', 'error');
        }
        document.body.removeChild(textarea);
    }

    function handlePublishTweet() {
        const text = elements.tweetTextArea.value.trim();
        if (!text) {
            showToast('Tweet text cannot be empty', 'error');
            return;
        }

        const intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        const popupWidth = 600;
        const popupHeight = 450;
        const left = (window.innerWidth - popupWidth) / 2 + window.screenX;
        const top = (window.innerHeight - popupHeight) / 2 + window.screenY;

        window.open(
            intentUrl,
            'TweetWindow',
            `width=${popupWidth},height=${popupHeight},top=${top},left=${left},toolbar=0,menubar=0,location=0,status=0`
        );

        showToast('Opening 𝕏 / Twitter composer...', 'info');
    }

    // =========================================================================
    // Theme Management
    // =========================================================================
    function initTheme() {
        const savedTheme = localStorage.getItem('bq_theme');
        if (savedTheme) {
            document.documentElement.setAttribute('data-theme', savedTheme);
        } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            document.documentElement.setAttribute('data-theme', 'dark');
        }
    }

    function toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('bq_theme', newTheme);
    }

    // =========================================================================
    // Keyboard Shortcuts & Scrolling
    // =========================================================================
    function handleKeyboardShortcuts(e) {
        // Close modal on Escape
        if (e.key === 'Escape') {
            if (elements.tweetModal.style.display !== 'none') {
                closeTweetModal();
            } else if (elements.searchInput === document.activeElement) {
                clearSearch();
                elements.searchInput.blur();
            }
            return;
        }

        // Focus search on Ctrl+K or / (when not focused on an input)
        if ((e.ctrlKey && e.key.toLowerCase() === 'k') || (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA')) {
            e.preventDefault();
            elements.searchInput.focus();
            elements.searchInput.select();
            return;
        }

        // Refresh feed on 'r' when not in input
        if (e.key.toLowerCase() === 'r' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
            if (!e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault();
                loadReleaseNotes(true);
            }
        }
    }

    function handleScroll() {
        if (window.scrollY > 300) {
            elements.backToTopBtn.style.display = 'flex';
        } else {
            elements.backToTopBtn.style.display = 'none';
        }
    }

    // =========================================================================
    // Toast Notifications
    // =========================================================================
    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ';
        toast.innerHTML = `<span>${icon}</span><span>${escapeHtml(message)}</span>`;

        elements.toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => {
                if (toast.parentElement) toast.parentElement.removeChild(toast);
            }, 300);
        }, 3200);
    }

    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    // Start App
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
