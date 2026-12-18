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

const archiveForm = document.querySelector('#archive-unlock-form');
const archivePin = document.querySelector('#archive-pin');
const archiveStatus = document.querySelector('#archive-status');
const archiveContent = document.querySelector('#archive-content');
const archiveLock = document.querySelector('#archive-lock');
const storyForm = document.querySelector('#story-form');
const storyTitle = document.querySelector('#story-title');
const storyBody = document.querySelector('#story-body');
const storyList = document.querySelector('#story-list');
const photoUploadForm = document.querySelector('#photo-upload-form');
const photoInput = document.querySelector('#private-photo-file');
const privatePhoto = document.querySelector('#private-photo');
const privatePhotoImage = document.querySelector('#private-photo-image');
const photoEmpty = document.querySelector('#archive-photo-empty');
const supabaseConfig = window.PORTFOLIO_SUPABASE;
let archiveSession = null;

function setArchiveStatus(message, state = 'info') {
  if (!archiveStatus) return;
  archiveStatus.textContent = message;
  archiveStatus.dataset.state = state;
}

function getArchiveConfig() {
  const url = supabaseConfig?.url;
  const anonKey = supabaseConfig?.anonKey;
  if (!url?.startsWith('https://') || url.includes('YOUR_PROJECT') || !anonKey || anonKey.includes('YOUR_SUPABASE')) {
    throw new Error('Arsip belum dikonfigurasi. Pemilik situs perlu menyiapkan project Supabase.');
  }
  return { url: url.replace(/\/$/, ''), anonKey };
}

async function callArchive(action, data = {}, session = archiveSession) {
  const { url, anonKey } = getArchiveConfig();
  const result = await fetch(`${url}/functions/v1/archive`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${session || anonKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action, ...data }),
  });
  let response;
  try {
    response = await result.json();
  } catch {
    throw new Error('Layanan arsip mengirim respons yang tidak dapat dibaca.');
  }
  if (!result.ok) throw new Error(response.error || 'Permintaan arsip gagal.');
  return response;
}

function renderStories(stories) {
  if (!storyList) return;
  storyList.replaceChildren();
  if (!stories.length) {
    const empty = document.createElement('p');
    empty.className = 'story-empty';
    empty.textContent = 'Belum ada cerita. Tambahkan kenangan pertama di atas.';
    storyList.append(empty);
    return;
  }

  stories.forEach((story) => {
    const article = document.createElement('article');
    article.className = 'story-entry';
    const title = document.createElement('h5');
    title.textContent = story.title;
    const time = document.createElement('time');
    time.dateTime = story.created_at;
    time.textContent = new Date(story.created_at).toLocaleString('id-ID', { dateStyle: 'medium' });
    const body = document.createElement('p');
    body.textContent = story.body;
    const remove = document.createElement('button');
    remove.className = 'story-delete';
    remove.type = 'button';
    remove.textContent = 'Hapus cerita';
    remove.addEventListener('click', async () => {
      if (!window.confirm(`Hapus cerita “${story.title}”?`)) return;
      try {
        await callArchive('delete', { id: story.id });
        await refreshArchive();
        setArchiveStatus('Cerita dihapus.');
      } catch (error) {
        setArchiveStatus(error.message, 'error');
      }
    });
    article.append(title, time, body, remove);
    storyList.append(article);
  });
}

async function refreshArchive() {
  const result = await callArchive('list');
  renderStories(result.stories);
  if (result.photoUrl) {
    privatePhotoImage.src = result.photoUrl;
    privatePhoto.hidden = false;
    photoEmpty.hidden = true;
  } else {
    privatePhotoImage.removeAttribute('src');
    privatePhoto.hidden = true;
    photoEmpty.hidden = false;
  }
}

function lockArchive(message = 'Arsip terkunci.') {
  archiveSession = null;
  if (archiveContent) archiveContent.hidden = true;
  if (privatePhotoImage) privatePhotoImage.removeAttribute('src');
  if (archiveForm) archiveForm.hidden = false;
  if (archivePin) {
    archivePin.value = '';
    archivePin.focus({ preventScroll: true });
  }
  setArchiveStatus(message);
}

if (archiveForm && archivePin && archiveStatus && archiveContent && archiveLock && storyForm && storyTitle && storyBody && storyList && photoUploadForm && photoInput && privatePhoto && privatePhotoImage && photoEmpty) {
  archiveForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    setArchiveStatus('Memeriksa PIN…');
    const submit = archiveForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      const result = await callArchive('unlock', { pin: archivePin.value }, null);
      archiveSession = result.session;
      archiveForm.hidden = true;
      archiveContent.hidden = false;
      await refreshArchive();
      setArchiveStatus('Arsip terbuka.', 'success');
    } catch (error) {
      archiveSession = null;
      archiveContent.hidden = true;
      archiveForm.hidden = false;
      archivePin.value = '';
      setArchiveStatus(error.message, 'error');
    } finally {
      submit.disabled = false;
    }
  });

  archiveLock.addEventListener('click', () => lockArchive());

  storyForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = storyForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    setArchiveStatus('Menyimpan cerita…');
    try {
      await callArchive('create', { title: storyTitle.value, body: storyBody.value });
      storyForm.reset();
      await refreshArchive();
      setArchiveStatus('Cerita berhasil disimpan.', 'success');
    } catch (error) {
      setArchiveStatus(error.message, 'error');
    } finally {
      submit.disabled = false;
    }
  });

  photoUploadForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const file = photoInput.files?.[0];
    if (!file) return;
    if (file.type !== 'image/jpeg' || file.size > 8 * 1024 * 1024) {
      setArchiveStatus('Pilih foto JPEG dengan ukuran maksimal 8 MB.', 'error');
      return;
    }

    const submit = photoUploadForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    setArchiveStatus('Mengunggah foto ke penyimpanan privat…');
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.addEventListener('load', () => resolve(reader.result));
        reader.addEventListener('error', () => reject(new Error('File foto tidak dapat dibaca.')));
        reader.readAsDataURL(file);
      });
      const image = String(dataUrl).split(',')[1];
      if (!image) throw new Error('Data foto tidak valid.');
      await callArchive('upload', { image });
      photoUploadForm.reset();
      await refreshArchive();
      setArchiveStatus('Foto berhasil disimpan secara privat.', 'success');
    } catch (error) {
      setArchiveStatus(error.message, 'error');
    } finally {
      submit.disabled = false;
    }
  });
}
