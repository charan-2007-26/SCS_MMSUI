if (!Auth.guard(['STUDENT','FACULTY'])) throw new Error('Unauthorized');

const $ = selector => document.querySelector(selector);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const badge = value => `<span class="badge ${String(value||'').toLowerCase()}">${escapeHtml(value||'-')}</span>`;
const formatDate = value => value ? new Date(value).toLocaleString() : '-';
const userId = Number(localStorage.getItem('userId'));
let requests = [], departments = [], user = null, allUpdates = [];

function showSection(section){
  document.querySelectorAll('.page-section').forEach(el=>el.classList.toggle('active',el.id===section));
  document.querySelectorAll('.nav-link').forEach(el=>el.classList.toggle('active',el.dataset.section===section));
  const titles={dashboard:['Dashboard','Campus services'],request:['Create Maintenance Request','New service request'], 'my-requests':['My Requests','Request tracking'],history:['Maintenance History','Previous updates'],profile:['Profile','Account details']};
  $('#page-title').textContent=titles[section]?.[0]||'Dashboard'; $('#page-kicker').textContent=titles[section]?.[1]||'Campus services';
  $('.sidebar').classList.remove('open');
}

function renderRequests(){
  $('#user-total').textContent=requests.length;
  $('#user-progress').textContent=requests.filter(r=>['ASSIGNED','IN_PROGRESS','ON_HOLD'].includes(String(r.status).toUpperCase())).length;
  $('#user-resolved').textContent=requests.filter(r=>['RESOLVED','CLOSED'].includes(String(r.status).toUpperCase())).length;
  const recent=requests.slice(-4).reverse();
  $('#user-recent-table').innerHTML=recent.map(r=>`<tr><td><strong>#${r.requestId}</strong><span class="table-sub">${escapeHtml(r.title)}</span></td><td>${escapeHtml(r.asset?.assetName)}</td><td>${badge(r.priority)}</td><td>${badge(r.status)}</td><td>${escapeHtml(r.technician?.name||'Awaiting assignment')}</td></tr>`).join('')||'<tr><td colspan="5" class="empty-state">No requests submitted yet.</td></tr>';
  $('#my-request-table').innerHTML=requests.map(r=>`<tr><td><strong>#${r.requestId}</strong><span class="table-sub">${escapeHtml(r.title)}</span></td><td>${escapeHtml(r.asset?.assetName)}</td><td>${badge(r.priority)}</td><td>${badge(r.status)}</td><td>${escapeHtml(r.technician?.name||'Awaiting assignment')}</td><td>${formatDate(r.createdAt)}</td><td><button class="btn small secondary" data-history="${r.requestId}">View Details</button></td></tr>`).join('')||'<tr><td colspan="7" class="empty-state">No requests submitted yet.</td></tr>';
}

async function loadRequests(){
  requests=await API.get(`/requests/user/${userId}`);
  const updateGroups=await Promise.all(requests.map(r=>API.get(`/maintenance-updates/request/${r.requestId}`).catch(()=>[])));
  allUpdates=updateGroups.flat();
  renderRequests(); renderHistory();
}

function renderHistory(){
  $('#history-list').innerHTML=allUpdates.slice().reverse().map(u=>`<article class="timeline-item"><strong>${badge(u.updatedStatus)} · Request #${u.request?.requestId}</strong><p>${escapeHtml(u.updateDescription)}</p><small>${formatDate(u.updatedAt)} · ${escapeHtml(u.technician?.name||'Maintenance team')}</small></article>`).join('')||'<p class="empty-state">No maintenance updates yet.</p>';
}

async function loadAssets(){
  const assets=await API.get('/assets');
  $('[name="assetId"]').innerHTML=assets.filter(a=>['AVAILABLE','IN_USE'].includes(String(a.assetStatus).toUpperCase())).map(a=>`<option value="${a.assetId}">${escapeHtml(a.assetName)} (${escapeHtml(a.assetCode)})</option>`).join('')||'<option value="">No active assets available</option>';
}

async function loadProfile(){
  [user,departments]=await Promise.all([API.get(`/users/${userId}`),API.get('/departments')]);
  const form=$('#profile-form'); form.name.value=user.name||''; form.email.value=user.email||''; form.phone.value=user.phone||'';
  form.departmentId.innerHTML=departments.map(d=>`<option value="${d.departmentId}" ${user.department?.departmentId===d.departmentId?'selected':''}>${escapeHtml(d.departmentName)}</option>`).join('');
  $('#sidebar-name').textContent=user.name||'Campus User'; $('#sidebar-avatar').textContent=(user.name||'U').charAt(0).toUpperCase(); $('#welcome-name').textContent=(user.name||'Campus User').split(' ')[0];
}

$('#request-form').addEventListener('submit',async event=>{
  event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget));const message=$('#request-message');message.textContent='Submitting...';
  try{await API.post('/requests',{title:data.title,description:data.description,priority:data.priority,status:'OPEN',user:{userId},asset:{assetId:Number(data.assetId)}});message.textContent='Request submitted successfully.';message.className='form-message success';event.currentTarget.reset();await loadRequests();}catch(e){message.textContent=e.message;message.className='form-message';}
});

document.addEventListener('click',async event=>{
  const nav=event.target.closest('[data-section-link]');if(nav){showSection(nav.dataset.sectionLink);return;}
  const button=event.target.closest('[data-history]');if(!button)return;
  try{const updates=await API.get(`/maintenance-updates/request/${button.dataset.history}`);const request=requests.find(r=>r.requestId===Number(button.dataset.history));$('#history-content').innerHTML=`<div class="detail-grid"><div class="detail-box"><span>Request</span><strong>#${request.requestId} ${escapeHtml(request.title)}</strong></div><div class="detail-box"><span>Asset</span><strong>${escapeHtml(request.asset?.assetName)}</strong></div><div class="detail-box"><span>Status</span><strong>${badge(request.status)}</strong></div><div class="detail-box"><span>Technician</span><strong>${escapeHtml(request.technician?.name||'Awaiting assignment')}</strong></div></div><p>${escapeHtml(request.description)}</p>${updates.map(u=>`<div class="history-item"><strong>${escapeHtml(u.updatedStatus)} · ${formatDate(u.updatedAt)}</strong><p>${escapeHtml(u.updateDescription)}</p><small>${escapeHtml(u.technician?.name||'Maintenance team')}</small></div>`).join('')||'<p class="empty-state">No repair updates yet.</p>'}`;$('#history-modal').classList.add('open');}catch(e){alert(e.message);}
});

$('#profile-form').addEventListener('submit',async event=>{event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget));try{await API.put(`/users/${userId}`,{...user,name:data.name,email:data.email,phone:data.phone,department:{departmentId:Number(data.departmentId)}});$('#profile-message').textContent='Profile updated successfully.';$('#profile-message').className='form-message success';await loadProfile();}catch(e){$('#profile-message').textContent=e.message;}});
document.querySelectorAll('.nav-link').forEach(btn=>btn.addEventListener('click',()=>showSection(btn.dataset.section)));
document.querySelectorAll('[data-logout]').forEach(btn=>btn.addEventListener('click',Auth.logout));
$('.menu-btn').addEventListener('click',()=>$('.sidebar').classList.toggle('open'));
$('.modal-close').addEventListener('click',()=>$('#history-modal').classList.remove('open'));
$('#refresh-requests').addEventListener('click',()=>loadRequests().catch(e=>alert(e.message)));
$('#user-name').textContent=(localStorage.getItem('name')||'U').charAt(0).toUpperCase();
Promise.all([loadAssets(),loadRequests(),loadProfile()]).catch(e=>alert(e.message));
