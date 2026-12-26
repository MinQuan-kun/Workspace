// TodoApp's web Store contract, using its cross-origin JSON API instead of cookies.
const endpoint = 'https://todoapp-rust.minquan-kun.workers.dev/api/';

export async function request(path, method, body, token, aiKey) {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if (aiKey) headers.set('X-Gemini-Api-Key', aiKey);
  let response;
  try {
    response = await fetch(endpoint + path, {
      method, headers, body: JSON.stringify(body), credentials: 'omit',
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(aiKey || path === 'chat' ? 90000 : 20000),
    });
  } catch {
    throw Error('Không kết nối được với Miku Todo. Hãy kiểm tra mạng và thử lại.');
  }
  if (token && response.status === 401 && !path.startsWith('auth/')) {
    location.replace('index.html?expired');
    throw Error('Phiên đăng nhập đã hết hạn.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw Error(data?.error || 'Máy chủ chưa phản hồi. Vui lòng thử lại.');
  return data;
}

export function createStore(token) {
  let mode = 'system', key = '';
  const send = (path, method, body) => request(path, method, body, token,
    path === 'chat' && mode === 'custom' ? key : undefined);
  async function load(query = '') {
    const { projects, tasks } = await send('workspace' + query);
    return {
      projects,
      tasks: tasks.map(row => ({ ...row, tags: JSON.parse(row.tags_json), subtasks: JSON.parse(row.subtasks_json) })),
      sync_status: { pending_count: 0, is_online: navigator.onLine, last_error: null, last_sync_at: null },
    };
  }
  const settings = async () => ({ mode, has_custom_key: !!key, masked_key: '' });
  async function chat(path, body) {
    const data = await send(path, 'POST', body);
    return { ...data, snapshot: await load() };
  }
  return {
    load,
    week: async (start, end) => (await load('?' + new URLSearchParams({ start, end }))).tasks,
    async change(c) {
      switch (c.kind) {
        case 'save':
          return send(c.task ? 'tasks/' + c.task.id : 'tasks', c.task ? 'PUT' : 'POST', {
            ...c.value, due_at: c.value.due_at || '', project_id: c.value.project_id || '',
            expected_version: c.task?.updated_at, tz_offset_minutes: new Date().getTimezoneOffset(),
          });
        case 'delete': return send('tasks/' + c.id, 'DELETE');
        case 'restore': return send('tasks/' + c.id + '/restore', 'POST');
        case 'project': return send('projects', 'POST', { name: c.name, color: c.color });
        case 'removeProject': return send('projects/' + c.id, 'DELETE');
        default: throw Error('Thao tác không hợp lệ.');
      }
    },
    getAiSettings: settings,
    async setAiSettings(nextMode, nextKey) {
      mode = nextMode;
      if (nextKey !== null) key = nextKey;
      return settings();
    },
    chat: (message, history, tz_offset_minutes) => chat('chat', { message, history, tz_offset_minutes }),
    confirm: (id, selected) => chat('chat/confirm', { id, selected }),
  };
}
