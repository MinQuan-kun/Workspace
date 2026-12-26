import { createStore, request } from './api.js';

const dialog = document.querySelector('#account');
const form = dialog.querySelector('form');
const submit = dialog.querySelector('#submit');
const back = dialog.querySelector('#back');
const error = dialog.querySelector('[role=alert]');
const code = dialog.querySelector('code');
const modes = {
  login: ['Đăng nhập', 'email', 'password'],
  register: ['Tạo tài khoản', 'username', 'email', 'password'],
  'reset-password': ['Đặt lại mật khẩu', 'email', 'recovery_code', 'new_password'],
  'change-password': ['Đổi mật khẩu', 'current_password', 'new_password'],
  'recovery-code': ['Tạo mã khôi phục mới', 'current_password'],
  saved: ['Lưu mã khôi phục'],
};
let mode, session, mounted = false;

function show(next, recovery = '') {
  mode = next;
  const [title, ...fields] = modes[mode];
  dialog.querySelector('#heading').textContent = title;
  dialog.querySelector('#subtitle').textContent = recovery
    ? 'Hãy lưu mã này ở nơi an toàn. Bạn sẽ cần mã để đặt lại mật khẩu.'
    : session?.user.email || 'Đồng bộ công việc với tài khoản Miku Todo.';
  form.reset();
  for (const input of form.querySelectorAll('input')) {
    input.parentElement.hidden = input.disabled = !fields.includes(input.name);
  }
  form.elements.password.autocomplete = mode === 'register' ? 'new-password' : 'current-password';
  form.elements.password.minLength = mode === 'register' ? 6 : 1;
  error.textContent = '';
  code.textContent = recovery;
  code.hidden = !recovery;
  submit.textContent = recovery ? 'Tôi đã lưu mã' : title;
  const links = {
    login: ['register', 'reset-password'],
    register: ['login'],
    'reset-password': ['login'],
    'change-password': ['recovery-code'],
    'recovery-code': ['change-password'],
    saved: [],
  };
  for (const button of dialog.querySelectorAll('[data-mode]')) {
    button.hidden = !links[mode].includes(button.dataset.mode);
  }
  back.hidden = !mounted || !!recovery;
  if (!dialog.open) dialog.showModal();
}

async function openWorkspace() {
  const { mount } = await import('./vendor/workspace.js');
  const { token, user } = session;
  const store = createStore(token);
  const initial = await store.load();
  mount(document.querySelector('#workspace'), {
    user, store, initial,
    account: () => show('change-password'),
    logout: () => location.replace('index.html'),
  });
  mounted = true;
  dialog.close();
}

for (const button of dialog.querySelectorAll('[data-mode]')) {
  button.onclick = () => show(button.dataset.mode);
}
back.onclick = () => dialog.close();
dialog.oncancel = event => {
  if (!mounted || mode === 'saved' || submit.disabled) event.preventDefault();
};
dialog.onclose = () => { form.reset(); code.textContent = ''; };
form.onsubmit = async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const buttons = dialog.querySelectorAll('button');
  buttons.forEach(button => { button.disabled = true; });
  error.textContent = '';
  try {
    if (mode === 'saved') {
      if (mounted) dialog.close();
      else if (session) await openWorkspace();
      else show('login');
      return;
    }
    const data = await request('auth/' + mode, 'POST', Object.fromEntries(new FormData(form)), session?.token);
    if (mode === 'login' || mode === 'register') {
      if (!data.token || !data.user) throw Error('Không thể đăng nhập.');
      session = { token: data.token, user: data.user };
    }
    if (data.recovery_code) show('saved', data.recovery_code);
    else if (mounted) dialog.close();
    else await openWorkspace();
  } catch (e) {
    if (!mounted && mode !== 'saved') session = undefined;
    error.textContent = e.message;
  } finally {
    buttons.forEach(button => { button.disabled = false; });
  }
};
show('login');
submit.disabled = false;
if (location.search === '?expired') error.textContent = 'Phiên đã hết hạn. Vui lòng đăng nhập lại.';

// Let Todo handle Escape inside its editors and panels first.
window.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.repeat || window.parent === window) return;
  if (mounted && (dialog.open || document.querySelector('.mt.with-panel, .mt.menu, .mt .filters, #edit-title'))) return;
  if (mounted && event.target.matches('input, textarea, select')) return;
  window.parent.postMessage('miku-todo:exit-screen', location.origin);
});
