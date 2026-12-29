/* Cook Smart Solutions — site scripts */
(function () {
    'use strict';

    // ——— Mobile nav toggle ———
    const toggle = document.querySelector('.nav-toggle');
    const links  = document.querySelector('.nav-links');
    if (toggle && links) {
        toggle.addEventListener('click', () => {
            links.classList.toggle('open');
            toggle.setAttribute('aria-expanded', links.classList.contains('open'));
        });
        links.querySelectorAll('a').forEach(a => a.addEventListener('click', () => links.classList.remove('open')));
    }

    // ——— Reveal-on-scroll ———
    const revealEls = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window && revealEls.length) {
        const io = new IntersectionObserver((entries) => {
            entries.forEach(e => {
                if (e.isIntersecting) {
                    e.target.classList.add('visible');
                    io.unobserve(e.target);
                }
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
        revealEls.forEach(el => io.observe(el));
    } else {
        revealEls.forEach(el => el.classList.add('visible'));
    }

    // ——— Service-card cursor glow ———
    document.querySelectorAll('.service-card').forEach(card => {
        card.addEventListener('mousemove', (e) => {
            const r = card.getBoundingClientRect();
            card.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%');
            card.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%');
        });
    });

    // ——— Animated stat counters ———
    const counters = document.querySelectorAll('[data-count]');
    if ('IntersectionObserver' in window && counters.length) {
        const countIO = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                const el = entry.target;
                const target = parseFloat(el.dataset.count);
                const decimals = (el.dataset.count.split('.')[1] || '').length;
                const suffix = el.dataset.suffix || '';
                const duration = 1400;
                const start = performance.now();
                const step = (now) => {
                    const p = Math.min((now - start) / duration, 1);
                    const eased = 1 - Math.pow(1 - p, 3);
                    const val = target * eased;
                    el.textContent = (decimals > 0 ? val.toFixed(decimals) : Math.round(val)) + suffix;
                    if (p < 1) requestAnimationFrame(step);
                };
                requestAnimationFrame(step);
                countIO.unobserve(el);
            });
        }, { threshold: 0.4 });
        counters.forEach(c => countIO.observe(c));
    }

    // ——— Optional live Google Reviews sync (via /api/reviews) ———
    const reviewsGrid = document.querySelector('[data-reviews-grid]');
    if (reviewsGrid) {
        const escapeHtml = (str) => String(str).replace(/[&<>"']/g, (c) => (
            { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
        ));

        fetch('/api/reviews', { headers: { Accept: 'application/json' } })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (!data || !data.configured || !Array.isArray(data.reviews) || data.reviews.length === 0) {
                    return;
                }

                reviewsGrid.innerHTML = data.reviews.map((rev) => {
                    const starsCount = Math.max(1, Math.min(5, Math.round(Number(rev.rating) || 5)));
                    const stars = '★'.repeat(starsCount) + '☆'.repeat(5 - starsCount);
                    const text = rev.text
                        ? `<p class="testimonial-text">"${escapeHtml(rev.text)}"</p>`
                        : `<p class="testimonial-text">Left a ${starsCount}-star rating on Google.</p>`;
                    return `
                        <div class="testimonial-card reveal visible">
                            <div class="testimonial-stars" aria-label="${starsCount} out of 5 stars">${stars}</div>
                            ${text}
                            <p class="testimonial-author-name">${escapeHtml(rev.author || 'Google Reviewer')}</p>
                            <p class="testimonial-author-meta">Google Review · ${escapeHtml(rev.relativeTime || 'Verified Client')}</p>
                        </div>
                    `;
                }).join('');

                const summaryEl = document.querySelector('[data-review-summary]');
                if (summaryEl && typeof data.rating === 'number' && typeof data.reviewCount === 'number') {
                    const label = data.reviewCount === 1 ? 'review' : 'reviews';
                    summaryEl.textContent = `Real reviews from real clients — rated ${data.rating.toFixed(1)} stars on Google (${data.reviewCount} ${label}).`;
                }
            })
            .catch(() => {
                // Silently keep static built-in reviews on offline/local preview.
            });
    }
})();
