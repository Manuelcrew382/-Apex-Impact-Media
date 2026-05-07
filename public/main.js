document.addEventListener('DOMContentLoaded', () => {
    // 1. Initialize Lucide Icons
    lucide.createIcons();

    // 2. Initialize Lenis Smooth Scroll
    const lenis = new Lenis();

    lenis.on('scroll', (e) => {
        ScrollTrigger.update();
        const progressBar = document.getElementById('scroll-progress');
        if (progressBar) {
            progressBar.style.width = `${e.progress * 100}%`;
        }
    });

    function raf(time) {
        lenis.raf(time);
        requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);

    // 4. GSAP Registration
    gsap.registerPlugin(ScrollTrigger);


    // 6. Hero Animations
    const heroTl = gsap.timeline();

    // Subtle mouse follow for the central blob
    document.addEventListener('mousemove', (e) => {
        const { clientX, clientY } = e;
        const xPos = (clientX / window.innerWidth - 0.5) * 30;
        const yPos = (clientY / window.innerHeight - 0.5) * 30;

        gsap.to('.blob', {
            x: xPos,
            y: yPos,
            duration: 1.5,
            ease: 'power2.out'
        });
    });

    heroTl.from('.badge', { opacity: 0, y: 20, duration: 0.8, ease: 'power3.out' })
        .from('h1', { opacity: 0, y: 30, duration: 1, ease: 'power4.out' }, '-=0.5')
        .from('.hero p', { opacity: 0, y: 20, duration: 0.8, ease: 'power3.out' }, '-=0.6')
        .from('.hero-btns', { opacity: 0, y: 20, duration: 0.8, ease: 'power3.out' }, '-=0.6')
        .from('.blob', { opacity: 0, scale: 0.8, duration: 2, stagger: 0.3, ease: 'elastic.out(1, 0.5)' }, '-=1');

    // 7. Navbar Scroll Effect
    const navbar = document.getElementById('navbar');
    window.addEventListener('scroll', () => {
        const floatingCta = document.getElementById('floating-cta');
        if (window.scrollY > 500) {
            navbar.classList.add('scrolled');
            if (floatingCta) floatingCta.classList.add('visible');
        } else {
            navbar.classList.remove('scrolled');
            if (floatingCta) floatingCta.classList.remove('visible');
        }
    });

    // 8. Form Submission
    const contactForm = document.querySelector('.contact-form');
    if (contactForm) {
        contactForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const submitBtn = contactForm.querySelector('button');
            const originalText = submitBtn.textContent;
            submitBtn.disabled = true;
            submitBtn.textContent = 'Enviando...';

            const formData = {
                name: contactForm.querySelector('input[type="text"]').value,
                email: contactForm.querySelector('input[type="email"]').value,
                message: contactForm.querySelector('textarea').value
            };

            try {
                const response = await fetch('/api/contact', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(formData)
                });
                const data = await response.json();
                alert(data.message);
                if (data.success) contactForm.reset();
            } catch (error) {
                alert('No se pudo conectar con el servidor.');
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        });
    }

    // 9. Hamburger Menu Logic
    const menuToggle = document.getElementById('menu-toggle');
    const menuOverlay = document.getElementById('menu-overlay');
    const menuClose = document.getElementById('menu-close');
    const menuLinks = document.querySelectorAll('.menu-link');

    if (menuToggle && menuOverlay && menuClose) {
        const toggleMenu = (open) => {
            if (open) {
                menuOverlay.classList.add('open');
                lenis.stop(); // Stop scroll when menu is open
                gsap.from('.menu-link', {
                    y: 50,
                    opacity: 0,
                    duration: 0.6,
                    stagger: 0.1,
                    ease: 'power3.out',
                    delay: 0.2
                });
            } else {
                menuOverlay.classList.remove('open');
                lenis.start();
            }
        };

        menuToggle.addEventListener('click', () => toggleMenu(true));
        menuClose.addEventListener('click', () => toggleMenu(false));

        menuLinks.forEach(link => {
            link.addEventListener('click', () => toggleMenu(false));
        });
    }

    // 10. Extra Section Animations
    const methodSteps = document.querySelector('.method-steps');
    if (methodSteps) {
        gsap.from('.method-step', {
            scrollTrigger: {
                trigger: '.method-steps',
                start: 'top 85%',
            },
            opacity: 0,
            y: 40,
            duration: 0.8,
            stagger: 0.2,
            ease: 'power3.out'
        });
    }

    // 10.1 Social Proof Entry Animation
    const testimonialsModern = document.querySelector('.testimonials-modern');
    if (testimonialsModern) {
        gsap.from('.testimonial-node', {
            scrollTrigger: {
                trigger: '.testimonials-modern',
                start: 'top 85%',
            },
            opacity: 0,
            y: 40,
            duration: 1,
            stagger: 0.1,
            ease: 'power3.out'
        });
    }

    // 10.2 FAQ Accordion Logic
    const faqItems = document.querySelectorAll('.faq-item');
    faqItems.forEach(item => {
        item.addEventListener('click', () => {
            const isActive = item.classList.contains('active');
            faqItems.forEach(i => i.classList.remove('active'));
            if (!isActive) item.classList.add('active');
        });
    });
    /*
        gsap.from('.stack-item', {
            scrollTrigger: {
                trigger: '.stack-grid',
                start: 'top 85%',
            },
            opacity: 0,
            scale: 0.8,
            y: 30,
            duration: 0.8,
            stagger: 0.1,
            ease: 'back.out(1.7)'
        });
    */



    // 10. Smooth scroll for nav links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                lenis.scrollTo(target);
            }
        });
    });

    // 12. Dynamic Projects Loading (Consolidated)
    async function loadProjects() {
        const grid = document.querySelector('.projects-grid');
        if (!grid) return;

        try {
            const res = await fetch('/api/projects');
            const projects = await res.json();
            
            if (projects.length === 0) {
                grid.innerHTML = '<p style="color: var(--text-dim); text-align:center; grid-column:1/-1;">Aún no hay proyectos publicados.</p>';
                return;
            }

            grid.innerHTML = projects.map(p => `
                <div class="project-card">
                    <div class="project-img">
                        <img src="${p.image || 'https://via.placeholder.com/800x600'}" alt="${p.title}" style="width:100%; height:100%; object-fit:cover;">
                    </div>
                    <div class="project-info">
                        <h3>${p.title}</h3>
                        <p>${p.description}</p>
                        <span class="tag">${p.tag || 'Elite'}</span>
                    </div>
                </div>
            `).join('');

            // Animate cards after they are added
            gsap.from('.project-card', {
                scrollTrigger: {
                    trigger: '.projects-grid',
                    start: 'top 85%',
                },
                opacity: 0,
                y: 30,
                duration: 0.8,
                stagger: 0.15,
                ease: 'power2.out'
            });

            lucide.createIcons();
        } catch (e) {
            console.error('Error loading dynamic projects:', e);
            grid.innerHTML = '<p style="color:red; text-align:center; grid-column:1/-1;">Error al cargar los proyectos.</p>';
        }
    }

    loadProjects();

    // 13. Theme Toggle Logic
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
        const body = document.body;

        // Check for saved theme
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme === 'light') {
            body.classList.add('light-mode');
            updateThemeIcon(true);
        }

        themeToggle.addEventListener('click', () => {
            const isLight = body.classList.toggle('light-mode');
            localStorage.setItem('theme', isLight ? 'light' : 'dark');
            updateThemeIcon(isLight);
        });

        function updateThemeIcon(isLight) {
            const icon = themeToggle.querySelector('i');
            if (icon) {
                icon.setAttribute('data-lucide', isLight ? 'sun' : 'moon');
                lucide.createIcons(); // Re-initialize icons to apply change
            }
        }
    }

    // 14. Interaction Tracking
    async function trackEvent(type, details = null) {
        try {
            await fetch('/api/metrics', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ type, details })
            });
        } catch (e) { console.warn('Tracking failed'); }
    }

    // 11. Cookie Banner Logic
    const cookieBanner = document.getElementById('cookie-banner');
    const acceptBtn = document.getElementById('accept-cookies');

    if (cookieBanner && !localStorage.getItem('cookies-accepted')) {
        setTimeout(() => {
            cookieBanner.classList.add('show');
        }, 2000);
    }

    if (acceptBtn) {
        acceptBtn.addEventListener('click', () => {
            cookieBanner.classList.remove('show');
            localStorage.setItem('cookies-accepted', 'true');
            setTimeout(() => {
                cookieBanner.style.display = 'none';
            }, 600);
        });
    }

    trackEvent('page_view', window.location.pathname);

    // Global click tracker with coordinates for heatmap analysis
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('a, button');
        // Calculate relative coordinates in %
        const x = ((e.pageX / document.documentElement.scrollWidth) * 100).toFixed(2);
        const y = ((e.pageY / document.documentElement.scrollHeight) * 100).toFixed(2);
        const coords = `${x}%,${y}%`;

        if (btn) {
            const text = btn.innerText.trim() || btn.getAttribute('aria-label') || 'unnamed-element';
            trackEvent('click', text + ' @ ' + coords);
        } else {
            // Track clicks even on non-buttons for full heatmap
            trackEvent('heatmap_point', coords);
        }
    });

    // Final safety: ensure scroll is active
    lenis.start();
});
