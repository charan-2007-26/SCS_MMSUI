if (!Auth.guard(['ADMIN'])) throw new Error('Unauthorized');

const state = { departments: [], users: [], assets: [], requests: [], updates: [] };
const $ = selector => document.querySelector(selector);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const badge = value => `<span class="badge ${String(value || '').toLowerCase()}">${escapeHtml(value || '-')}</span>`;
const idOf = item => item?.userId || item?.departmentId || item?.assetId || item?.requestId;
const formatDate = value => value ? new Date(value).toLocaleString() : '-';

function showSection(section) {
  document.querySelectorAll('.page-section').forEach(el => el.classList.toggle('active', el.id === section));
  document.querySelectorAll('.nav-link').forEach(el => el.classList.toggle('active', el.dataset.section === section));
  const titles = { overview:['Dashboard Overview','Operations overview'], users:['User Management','Campus accounts'], departments:['Department Management','Campus organization'], assets:['Asset Management','Campus resources'], requests:['Service Request Management','Maintenance operations'], technicians:['Technician Management','Maintenance team'], maintenance:['Maintenance History','Repair records'], profile:['Profile & Settings','Account preferences'] };
  $('#page-title').textContent = titles[section]?.[0] || 'Dashboard';
  $('#page-kicker').textContent = titles[section]?.[1] || 'Campus operations';
  $('.sidebar').classList.remove('open');
}

function countBy(items, key) {
  return items.reduce((out, item) => { const value = String(item[key] || 'UNKNOWN').toUpperCase(); out[value] = (out[value] || 0) + 1; return out; }, {});
}

function renderCharts() {
  const status = countBy(state.requests, 'status');
  const statuses = ['OPEN','ASSIGNED','IN_PROGRESS','ON_HOLD','RESOLVED','CLOSED'];
  const max = Math.max(...statuses.map(s => status[s] || 0), 1);
  $('#status-chart').innerHTML = statuses.map(s => `<div class="bar-column"><div class="bar-value">${status[s] || 0}</div><div class="bar" style="height:${Math.max(8, (status[s] || 0) / max * 130)}px"></div><div class="bar-label">${s.replace('_',' ')}</div></div>`).join('');
  const priority = countBy(state.requests, 'priority');
  const priorities = ['URGENT','HIGH','MEDIUM','LOW'];
  const priorityMax = Math.max(...priorities.map(p => priority[p] || 0), 1);
  $('#priority-chart').innerHTML = priorities.map(p => `<div class="priority-row"><span>${p}</span><div class="priority-track"><div class="priority-fill" style="width:${(priority[p] || 0) / priorityMax * 100}%"></div></div><strong>${priority[p] || 0}</strong></div>`).join('');
}

function renderAll() {
  $('#stat-departments').textContent = state.departments.length;
  $('#stat-users').textContent = state.users.length;
  $('#stat-assets').textContent = state.assets.length;
  $('#stat-open').textContent = state.requests.filter(r => !['RESOLVED','CLOSED'].includes(String(r.status).toUpperCase())).length;
  $('#stat-resolved').textContent = state.requests.filter(r => ['RESOLVED','CLOSED'].includes(String(r.status).toUpperCase())).length;
  renderCharts();
  $('#recent-requests').innerHTML = state.requests.slice(-5).reverse().map(r => `<tr><td><div class="table-title"><span class="table-dot"></span>#${r.requestId} ${escapeHtml(r.title)}</div></td><td>${escapeHtml(r.user?.name)}</td><td>${badge(r.priority)}</td><td>${badge(r.status)}</td><td>${escapeHtml(r.technician?.name || 'Unassigned')}</td></tr>`).join('') || '<tr><td colspan="5" class="empty-state">No requests yet.</td></tr>';
  renderDepartments(); renderUsers(); renderAssets(); renderRequests(); renderTechnicians(); renderMaintenance();
}

function renderDepartments() {
  $('#department-table').innerHTML = state.departments.map(d => `<tr><td><strong>${escapeHtml(d.departmentName)}</strong></td><td>${escapeHtml(d.building)}</td><td>${d.floor ?? '-'}</td><td><button class="btn small secondary" data-edit="department" data-id="${d.departmentId}">Edit</button> <button class="btn small danger" data-delete="department" data-id="${d.departmentId}">Delete</button></td></tr>`).join('');
}

function renderUsers() {
  const query = ($('#user-search')?.value || '').toLowerCase();
  const role = $('#role-filter')?.value || '';
  const filtered = state.users.filter(u => (!query || `${u.name} ${u.email}`.toLowerCase().includes(query)) && (!role || u.role === role));
  $('#user-table').innerHTML = filtered.map(u => `<tr><td><strong>${escapeHtml(u.name)}</strong><span class="table-sub">${escapeHtml(u.phone || 'No phone')}</span></td><td>${escapeHtml(u.email)}</td><td>${badge(u.role)}</td><td>${escapeHtml(u.department?.departmentName || '-')}</td><td><button class="btn small secondary" data-edit="user" data-id="${u.userId}">Edit</button> <button class="btn small danger" data-delete="user" data-id="${u.userId}">Delete</button></td></tr>`).join('');
}

function renderAssets() {
  $('#asset-table').innerHTML = state.assets.map(a => `<tr><td><strong>${escapeHtml(a.assetName)}</strong><span class="table-sub">${escapeHtml(a.location || '')}</span></td><td>${escapeHtml(a.assetCode)}</td><td>${escapeHtml(a.assetType)}</td><td>${escapeHtml(a.department?.departmentName || '-')}</td><td>${badge(a.assetStatus)}</td><td><button class="btn small secondary" data-edit="asset" data-id="${a.assetId}">Edit</button> <button class="btn small danger" data-delete="asset" data-id="${a.assetId}">Delete</button></td></tr>`).join('');
}

function renderRequests() {
  const technicians = state.users.filter(u => String(u.role).toUpperCase() === 'TECHNICIAN');
  $('#request-table').innerHTML = state.requests.map(r => {
    const options = technicians.map(t => `<option value="${t.userId}" ${r.technician?.userId === t.userId ? 'selected' : ''}>${escapeHtml(t.name)}</option>`).join('');
    return `<tr><td><strong>#${r.requestId}</strong><span class="table-sub">${escapeHtml(r.title)}</span></td><td>${escapeHtml(r.user?.name)}</td><td>${escapeHtml(r.asset?.assetName)}</td><td>${badge(r.priority)}</td><td>${badge(r.status)}</td><td>${escapeHtml(r.technician?.name || 'Unassigned')}</td><td><select class="assign-select" data-id="${r.requestId}" aria-label="Assign technician"><option value="">Unassigned</option>${options}</select></td></tr>`;
  }).join('');
}

function renderTechnicians() {
  const technicians = state.users.filter(u => String(u.role).toUpperCase() === 'TECHNICIAN');
  $('#technician-grid').innerHTML = technicians.map(t => {
    const assigned = state.requests.filter(r => r.technician?.userId === t.userId && !['RESOLVED','CLOSED'].includes(String(r.status).toUpperCase())).length;
    return `<article class="tech-card"><div class="tech-card-head"><div class="avatar">${escapeHtml(t.name?.charAt(0) || 'T')}</div><div><h3>${escapeHtml(t.name)}</h3><p>${escapeHtml(t.email)}</p></div></div><div class="tech-card-footer"><span>Active tasks <strong>${assigned}</strong></span><span>${badge(t.role)}</span></div></article>`;
  }).join('') || '<p class="empty-state">No technicians available.</p>';
}

function renderMaintenance() {
  $('#maintenance-table').innerHTML = state.updates.map(u => `<tr><td><strong>#${u.request?.requestId}</strong><span class="table-sub">${escapeHtml(u.request?.title)}</span></td><td>${escapeHtml(u.request?.asset?.assetName)}</td><td>${escapeHtml(u.technician?.name)}</td><td>${badge(u.updatedStatus)}<span class="table-sub">${escapeHtml(u.updateDescription)}</span></td><td>${formatDate(u.updatedAt)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty-state">No maintenance updates yet.</td></tr>';
}

async function loadData() {
  try {
    const [departments, users, assets, requests, updates] = await Promise.all([API.get('/departments'),API.get('/users'),API.get('/assets'),API.get('/requests'),API.get('/maintenance-updates')]);
    Object.assign(state,{departments,users,assets,requests,updates}); renderAll(); loadProfile();
  } catch (error) { alert(error.message); }
}

function openModal(type, item = {}) {
  const fields = {
    department:`<input type="hidden" name="id" value="${item.departmentId || ''}"><label>Name<input name="departmentName" value="${escapeHtml(item.departmentName || '')}" required></label><label>Building<input name="building" value="${escapeHtml(item.building || '')}" required></label><label>Floor<input name="floor" type="number" value="${item.floor || ''}" required></label>`,
    user:`<input type="hidden" name="id" value="${item.userId || ''}"><div class="form-grid"><label>Name<input name="name" value="${escapeHtml(item.name || '')}" required></label><label>Email<input name="email" type="email" value="${escapeHtml(item.email || '')}" required></label><label>Password<input name="password" type="password" value="${escapeHtml(item.password || '')}" required></label><label>Phone<input name="phone" value="${escapeHtml(item.phone || '')}"></label><label>Role<select name="role">${['ADMIN','STUDENT','FACULTY','TECHNICIAN'].map(v=>`<option ${item.role===v?'selected':''}>${v}</option>`).join('')}</select></label><label>Department<select name="departmentId">${state.departments.map(d=>`<option value="${d.departmentId}" ${item.department?.departmentId===d.departmentId?'selected':''}>${escapeHtml(d.departmentName)}</option>`).join('')}</select></label></div>`,
    asset:`<input type="hidden" name="id" value="${item.assetId || ''}"><div class="form-grid"><label>Name<input name="assetName" value="${escapeHtml(item.assetName || '')}" required></label><label>Code<input name="assetCode" value="${escapeHtml(item.assetCode || '')}" required></label><label>Type<input name="assetType" value="${escapeHtml(item.assetType || '')}" required></label><label>Department<select name="departmentId">${state.departments.map(d=>`<option value="${d.departmentId}" ${item.department?.departmentId===d.departmentId?'selected':''}>${escapeHtml(d.departmentName)}</option>`).join('')}</select></label><label>Location<input name="location" value="${escapeHtml(item.location || '')}" required></label><label>Purchase Date<input name="purchaseDate" type="date" value="${item.purchaseDate || ''}" required></label><label>Status<select name="assetStatus">${['AVAILABLE','IN_USE','MAINTENANCE','OUT_OF_SERVICE'].map(v=>`<option ${item.assetStatus===v?'selected':''}>${v}</option>`).join('')}</select></label></div>`
  };
  $('#modal-title').textContent = `${item && idOf(item) ? 'Edit' : 'Add'} ${type}`;
  $('#modal-form').dataset.type = type;
  $('#modal-form').innerHTML = fields[type] + '<button class="btn primary full" type="submit">Save Changes</button>';
  $('#modal').classList.add('open'); $('#modal').setAttribute('aria-hidden','false');
}

function closeModal(){ $('#modal').classList.remove('open'); $('#modal').setAttribute('aria-hidden','true'); }

async function loadProfile(){
  const id = Number(localStorage.getItem('userId')); const user = state.users.find(u=>u.userId===id);
  if(!user) return;
  const form=$('#profile-form'); form.name.value=user.name||''; form.email.value=user.email||''; form.phone.value=user.phone||'';
  form.departmentId.innerHTML=state.departments.map(d=>`<option value="${d.departmentId}" ${user.department?.departmentId===d.departmentId?'selected':''}>${escapeHtml(d.departmentName)}</option>`).join('');
  $('#sidebar-name').textContent=user.name||'Administrator'; $('#sidebar-avatar').textContent=(user.name||'A').charAt(0).toUpperCase(); $('#welcome-name').textContent=(user.name||'Admin').split(' ')[0];
}

document.addEventListener('click', async event => {
  const nav=event.target.closest('[data-section-link]'); if(nav){showSection(nav.dataset.sectionLink);return;}
  const add=event.target.closest('[data-add]'); if(add){openModal(add.dataset.add);return;}
  const edit=event.target.closest('[data-edit]'); if(edit){const type=edit.dataset.edit;const collection=type==='department'?state.departments:type==='user'?state.users:state.assets;openModal(type,collection.find(x=>idOf(x)===Number(edit.dataset.id)));return;}
  const del=event.target.closest('[data-delete]'); if(del&&confirm('Delete this record?')){const path=del.dataset.delete==='department'?'departments':del.dataset.delete==='user'?'users':'assets';try{await API.delete(`/${path}/${del.dataset.id}`);await loadData();}catch(e){alert(e.message);} }
});

document.querySelectorAll('.nav-link').forEach(btn=>btn.addEventListener('click',()=>showSection(btn.dataset.section)));
document.querySelectorAll('[data-logout]').forEach(btn=>btn.addEventListener('click',Auth.logout));
$('.menu-btn').addEventListener('click',()=>$('.sidebar').classList.toggle('open'));
$('.modal-close').addEventListener('click',closeModal);
$('#user-search').addEventListener('input',renderUsers); $('#role-filter').addEventListener('change',renderUsers);

$('#modal-form').addEventListener('submit',async event=>{
  event.preventDefault();const type=event.target.dataset.type;const data=Object.fromEntries(new FormData(event.target));const id=data.id;let path,body;
  if(type==='department'){path='/departments';body={departmentName:data.departmentName,building:data.building,floor:Number(data.floor)};}
  if(type==='user'){path='/users';body={name:data.name,email:data.email,password:data.password,phone:data.phone,role:data.role,department:{departmentId:Number(data.departmentId)}};}
  if(type==='asset'){path='/assets';body={assetName:data.assetName,assetCode:data.assetCode,assetType:data.assetType,location:data.location,purchaseDate:data.purchaseDate,assetStatus:data.assetStatus,department:{departmentId:Number(data.departmentId)}};}
  try{if(id)await API.put(`${path}/${id}`,body);else await API.post(path,body);closeModal();await loadData();}catch(e){alert(e.message);}
});

document.addEventListener('change',async event=>{if(!event.target.matches('.assign-select'))return;const id=event.target.value;if(!id)return;try{await API.put(`/requests/${event.target.dataset.id}/assign/${id}`);await loadData();}catch(e){alert(e.message);}});

$('#profile-form').addEventListener('submit',async event=>{event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget));const user=state.users.find(u=>u.userId===Number(localStorage.getItem('userId')));try{await API.put(`/users/${user.userId}`,{...user,name:data.name,email:data.email,phone:data.phone,department:{departmentId:Number(data.departmentId)}});$('#profile-message').textContent='Profile updated successfully.';$('#profile-message').className='form-message success';await loadData();}catch(e){$('#profile-message').textContent=e.message;}});
$('#change-password').addEventListener('click',async()=>{const password=$('#new-password').value;if(password.length<4)return alert('Password must be at least 4 characters.');const user=state.users.find(u=>u.userId===Number(localStorage.getItem('userId')));try{await API.put(`/users/${user.userId}`,{...user,password});$('#new-password').value='';alert('Password updated successfully.');}catch(e){alert(e.message);}});

$('#user-name').textContent=(localStorage.getItem('name')||'A').charAt(0).toUpperCase();
loadData();
