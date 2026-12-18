const menuToggle = document.querySelector('.menu-toggle');
const navLinks = document.querySelector('.nav-links');

function closeMenu() {
  if (!menuToggle || !navLinks) return;
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.setAttribute('aria-label', 'Buka menu');
  navLinks.classList.remove('is-open');
}

menuToggle?.addEventListener('click', () => {
  const isExpanded = menuToggle.getAttribute('aria-expanded') === 'true';
  menuToggle.setAttribute('aria-expanded', String(!isExpanded));
  menuToggle.setAttribute('aria-label', isExpanded ? 'Buka menu' : 'Tutup menu');
  navLinks?.classList.toggle('is-open', !isExpanded);
});

navLinks?.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', closeMenu);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMenu();
});

const year = document.querySelector('#year');
if (year) year.textContent = String(new Date().getFullYear());

const revealElements = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries, currentObserver) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        currentObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  revealElements.forEach((element) => observer.observe(element));
} else {
  revealElements.forEach((element) => element.classList.add('is-visible'));
}

const authForm = document.querySelector('#memory-auth-form');
const authStatus = document.querySelector('#memory-status');
const authEmail = document.querySelector('#memory-email');
const authPassword = document.querySelector('#memory-password');
const signUpButton = document.querySelector('#memory-signup');
const signOutButton = document.querySelector('#memory-signout');
const photoPanel = document.querySelector('#memory-photo');
const photo = document.querySelector('#memory-image');
const authPanel = document.querySelector('#memory-auth');
const config = window.PORTFOLIO_SUPABASE;

function showAuthError(error) {
  authStatus.textContent = `Terjadi kesalahan: ${error.message}`;
  authStatus.dataset.state = 'error';
}

if (authForm && authStatus && authEmail && authPassword && signUpButton && signOutButton && photoPanel && photo && authPanel) {
  const isConfigured = config?.url?.startsWith('https://')
    && config?.anonKey
    && !config.url.includes('YOUR_PROJECT')
    && !config.anonKey.includes('YOUR_SUPABASE');
  const supabaseClient = isConfigured && window.supabase
    ? window.supabase.createClient(config.url, config.anonKey)
    : null;

  function setSignedOut(message = 'Masuk atau buat akun untuk melihat foto kenangan.') {
    authPanel.hidden = false;
    authForm.hidden = false;
    signOutButton.hidden = true;
    photoPanel.hidden = true;
    photo.removeAttribute('src');
    authStatus.textContent = message;
    authStatus.dataset.state = 'info';
  }

  async function showMemory(session) {
    authForm.hidden = true;
    signOutButton.hidden = false;
    authStatus.textContent = `Masuk sebagai ${session.user.email}. Memuat foto…`;
    authStatus.dataset.state = 'info';

    const { data, error } = await supabaseClient.storage
      .from(config.bucket)
      .createSignedUrl(config.photoPath, 300);

    if (error) throw error;
    photo.src = data.signedUrl;
    photoPanel.hidden = false;
    authStatus.textContent = `Masuk sebagai ${session.user.email}.`;
  }

  async function restoreSession() {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    if (data.session) {
      await showMemory(data.session);
    } else {
      setSignedOut();
    }
  }

  if (!supabaseClient) {
    authStatus.textContent = 'Login belum aktif. Pemilik situs perlu mengatur project Supabase terlebih dahulu.';
    authStatus.dataset.state = 'error';
    authForm.hidden = true;
    signUpButton.hidden = true;
  } else {
    void restoreSession().catch(showAuthError);

    supabaseClient.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        if (session) {
          void showMemory(session).catch(showAuthError);
        } else {
          setSignedOut();
        }
      }, 0);
    });

    authForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      authStatus.textContent = 'Sedang masuk…';
      authStatus.dataset.state = 'info';

      const { error } = await supabaseClient.auth.signInWithPassword({
        email: authEmail.value.trim(),
        password: authPassword.value,
      });

      if (error) showAuthError(error);
    });

    signUpButton.addEventListener('click', async () => {
      if (!authForm.reportValidity()) return;
      authStatus.textContent = 'Sedang membuat akun…';
      authStatus.dataset.state = 'info';

      const { data, error } = await supabaseClient.auth.signUp({
        email: authEmail.value.trim(),
        password: authPassword.value,
        options: { emailRedirectTo: window.location.origin + window.location.pathname },
      });

      if (error) {
        showAuthError(error);
      } else if (!data.session) {
        authStatus.textContent = 'Akun dibuat. Periksa email untuk konfirmasi, lalu masuk.';
        authStatus.dataset.state = 'success';
      }
    });

    signOutButton.addEventListener('click', async () => {
      authStatus.textContent = 'Sedang keluar…';
      const { error } = await supabaseClient.auth.signOut();
      if (error) showAuthError(error);
    });
  }
}
