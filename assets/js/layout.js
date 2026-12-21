/* =====================================================================
   LAW-LINKER — Shared Responsive Navbar & Footer
   ===================================================================== */
(function () {
  const { escapeHtml } = window.LawLinkerAPI;
  const auth = window.LawLinkerAuth;

  function getActivePage() {
    const file = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    return file === '' ? 'index.html' : file;
  }

  function renderNavbar() {
    const mount = document.getElementById('ll-navbar');
    if (!mount) return;

    const active = getActivePage();
    const user = auth.getCurrentUser();
    const loggedIn = auth.isLoggedIn();

    const navItems = [
      { href: 'index.html', label: 'Home' },
      { href: 'hire.html', label: 'Find Lawyers' },
      { href: 'law.html', label: 'Laws & Rights' },
      { href: 'know-criminal.html', label: 'Know Criminal' },
      { href: 'contact.html', label: 'Contact' },
    ];

    const linksHtml = navItems
      .map((item) => {
        const isCurrent =
          active === item.href ||
          (active === 'lawyer-detail.html' && item.href === 'hire.html') ||
          (active === 'add_lawyer.html' && item.href === 'hire.html');
        return `<li><a href="${item.href}" class="${isCurrent ? 'active' : ''}">${item.label}</a></li>`;
      })
      .join('');

    const actionsHtml = loggedIn
      ? `
        <a href="dashboard.html" class="btn btn-gold btn-sm">
          <i class="fa-solid fa-user-circle"></i>
          ${escapeHtml(user?.name ? user.name.split(' ')[0] : 'Dashboard')}
        </a>
        <button type="button" id="ll-nav-logout" class="btn btn-outline-light btn-sm">
          <i class="fa-solid fa-right-from-bracket"></i> Logout
        </button>
      `
      : `
        <a href="login.html" class="btn btn-outline-light btn-sm">Sign In</a>
        <a href="login.html?tab=register" class="btn btn-gold btn-sm">Get Started</a>
      `;

    mount.innerHTML = `
      <header class="ll-header">
        <div class="container">
          <nav class="ll-nav" aria-label="Main navigation">
            <a href="index.html" class="ll-brand">
              <span class="ll-brand-icon"><i class="fa-solid fa-scale-balanced"></i></span>
              <span>Law-<em>Linker</em></span>
            </a>

            <button
              type="button"
              class="ll-mobile-toggle"
              id="ll-mobile-toggle"
              aria-label="Toggle navigation menu"
              aria-expanded="false"
            >
              <i class="fa-solid fa-bars"></i>
            </button>

            <div class="ll-nav-collapse" id="ll-nav-collapse">
              <ul class="ll-nav-links">${linksHtml}</ul>
              <div class="ll-nav-actions">${actionsHtml}</div>
            </div>
          </nav>
        </div>
      </header>
    `;

    const toggle = document.getElementById('ll-mobile-toggle');
    const collapse = document.getElementById('ll-nav-collapse');
    if (toggle && collapse) {
      toggle.addEventListener('click', () => {
        const isOpen = collapse.classList.toggle('open');
        toggle.setAttribute('aria-expanded', String(isOpen));
        toggle.innerHTML = isOpen
          ? '<i class="fa-solid fa-xmark"></i>'
          : '<i class="fa-solid fa-bars"></i>';
      });
    }

    const logoutBtn = document.getElementById('ll-nav-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => auth.logout('index.html'));
    }
  }

  function renderFooter() {
    const mount = document.getElementById('ll-footer');
    if (!mount) return;

    const year = new Date().getFullYear();

    mount.innerHTML = `
      <footer class="ll-footer">
        <div class="container">
          <div class="ll-footer-grid">
            <div>
              <a href="index.html" class="ll-brand mb-2">
                <span class="ll-brand-icon"><i class="fa-solid fa-scale-balanced"></i></span>
                <span>Law-<em>Linker</em></span>
              </a>
              <p class="mt-2" style="font-size:0.88rem; color:#94a3b8;">
                Connecting citizens with legal awareness, demo consultations, and
                transparent appointment scheduling. Built as a full-stack educational MVP.
              </p>
            </div>

            <div>
              <h4>Platform</h4>
              <ul>
                <li><a href="index.html">Home</a></li>
                <li><a href="hire.html">Find a Lawyer</a></li>
                <li><a href="add_lawyer.html">Register as Lawyer (Demo)</a></li>
                <li><a href="dashboard.html">User Dashboard</a></li>
              </ul>
            </div>

            <div>
              <h4>Resources</h4>
              <ul>
                <li><a href="law.html">Laws & Rights Hub</a></li>
                <li><a href="know-criminal.html">Know Criminal (Demo)</a></li>
                <li><a href="contact.html">Contact Support</a></li>
                <li><a href="login.html">Login / Sign Up</a></li>
              </ul>
            </div>

            <div>
              <h4>Important Notice</h4>
              <p style="font-size:0.85rem; color:#94a3b8; line-height:1.55;">
                This platform uses <strong style="color:#e0b25a;">fictional demo data</strong>
                for lawyer profiles, testimonials, and Know Criminal search entries.
                All payments are simulated in <strong style="color:#e0b25a;">DEMO mode</strong>
                — no real money is charged.
              </p>
            </div>
          </div>

          <div class="ll-footer-bottom">
            <span>&copy; ${year} Law-Linker. Educational Full-Stack MVP.</span>
            <span>Not a substitute for licensed legal advice or official background checks.</span>
          </div>
        </div>
      </footer>
    `;
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderNavbar();
    renderFooter();
  });

  window.LawLinkerLayout = { renderNavbar, renderFooter };
})();
