if (!Auth.guard(['TECHNICIAN'])) throw new Error('Unauthorized');

const $ = selector => document.querySelector(selector);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const badge = value => `<span class="badge ${String(value||'').toLowerCase()}">${escapeHtml(value||'-')}</span>`;
const formatDate = value => value ? new Date(value).toLocaleString() : '-';
const technicianId = Number(localStorage.getItem('userId'));
let tasks=[], updates=[], technician=null, departments=[], selectedTaskId=null;

function showSection(section){
  document.querySelectorAll('.page-section').forEach(el=>el.classList.toggle('active',el.id===section));
  document.querySelectorAll('.nav-link').forEach(el=>el.classList.toggle('active',el.dataset.section===section));
  const titles={dashboard:['Technician Dashboard','Maintenance workspace'],tasks:['Assigned Tasks','Current assignments'],progress:['Update Maintenance Progress','Document repair work'],history:['Maintenance History','Previous work notes'],profile:['Profile','Account details']};
  $('#page-title').textContent=titles[section]?.[0]||'Dashboard'; $('#page-kicker').textContent=titles[section]?.[1]||'Maintenance workspace'; $('.sidebar').classList.remove('open');
}

function renderTasks(){
  $('#tech-assigned').textContent=tasks.length;
  $('#tech-progress').textContent=tasks.filter(r=>['ASSIGNED','IN_PROGRESS','ON_HOLD'].includes(String(r.status).toUpperCase())).length;
  $('#tech-resolved').textContent=tasks.filter(r=>['RESOLVED','CLOSED'].includes(String(r.status).toUpperCase())).length;
  const rows=tasks.map(r=>`<tr><td><strong>#${r.requestId}</strong><span class="table-sub">${escapeHtml(r.title)}</span></td><td>${escapeHtml(r.asset?.assetName)}</td><td>${escapeHtml(r.user?.name)}</td><td>${badge(r.priority)}</td><td>${badge(r.status)}</td><td>${formatDate(r.createdAt)}</td><td><button class="btn small secondary" data-task="${r.requestId}">View Details</button></td></tr>`).join('')||'<tr><td colspan="7" class="empty-state">No assigned tasks.</td></tr>';
  $('#task-table').innerHTML=rows;
  const priority=tasks.filter(r=>['URGENT','HIGH'].includes(String(r.priority).toUpperCase())).slice(0,5);
  $('#priority-task-table').innerHTML=priority.map(r=>`<tr><td><strong>#${r.requestId}</strong><span class="table-sub">${escapeHtml(r.title)}</span></td><td>${escapeHtml(r.asset?.assetName)}</td><td>${badge(r.priority)}</td><td>${badge(r.status)}</td><td><button class="btn small secondary" data-task="${r.requestId}">Open</button></td></tr>`).join('')||'<tr><td colspan="5" class="empty-state">No priority tasks right now.</td></tr>';
  $('[name="requestId"]').innerHTML=tasks.map(r=>`<option value="${r.requestId}">#${r.requestId} · ${escapeHtml(r.title)}</option>`).join('')||'<option value="">No assigned tasks</option>';
}

function renderHistory(){
  $('#tech-history').innerHTML=updates.slice().reverse().map(u=>`<article class="timeline-item"><strong>${badge(u.updatedStatus)} · Request #${u.request?.requestId}</strong><p>${escapeHtml(u.updateDescription)}</p><small>${formatDate(u.updatedAt)} · ${escapeHtml(u.request?.asset?.assetName||'Campus asset')}</small></article>`).join('')||'<p class="empty-state">No maintenance updates yet.</p>';
}

async function loadTasks(){
  const requests=await API.get('/requests'); tasks=requests.filter(r=>r.technician?.userId===technicianId);
  const updateGroups=await Promise.all(tasks.map(r=>API.get(`/maintenance-updates/request/${r.requestId}`).catch(()=>[])));
  updates=updateGroups.flat().filter(u=>u.technician?.userId===technicianId);
  renderTasks(); renderHistory();
}

async function loadProfile(){
  [technician,departments]=await Promise.all([API.get(`/users/${technicianId}`),API.get('/departments')]);
  const form=$('#profile-form');form.name.value=technician.name||'';form.email.value=technician.email||'';form.phone.value=technician.phone||'';
  form.departmentId.innerHTML=departments.map(d=>`<option value="${d.departmentId}" ${technician.department?.departmentId===d.departmentId?'selected':''}>${escapeHtml(d.departmentName)}</option>`).join('');
  $('#sidebar-name').textContent=technician.name||'Technician'; $('#sidebar-avatar').textContent=(technician.name||'T').charAt(0).toUpperCase(); $('#welcome-name').textContent=(technician.name||'Technician').split(' ')[0];
}

document.addEventListener('click',event=>{
  const nav=event.target.closest('[data-section-link]');if(nav){showSection(nav.dataset.sectionLink);return;}
  const button=event.target.closest('[data-task]');if(!button)return;
  const task=tasks.find(r=>r.requestId===Number(button.dataset.task));if(!task)return;
  selectedTaskId=task.requestId;
  $('#task-detail').innerHTML=`<div class="detail-grid"><div class="detail-box"><span>Request</span><strong>#${task.requestId} ${escapeHtml(task.title)}</strong></div><div class="detail-box"><span>Asset</span><strong>${escapeHtml(task.asset?.assetName)}</strong></div><div class="detail-box"><span>Priority</span><strong>${badge(task.priority)}</strong></div><div class="detail-box"><span>Status</span><strong>${badge(task.status)}</strong></div></div><p>${escapeHtml(task.description||'No description provided.')}</p><button class="btn primary" id="update-task">Update Maintenance Progress</button>`;
  $('#task-modal').classList.add('open');
});

document.addEventListener('click',event=>{if(event.target.id==='update-task'){ $('#task-modal').classList.remove('open');showSection('progress');$('[name="requestId"]').value=selectedTaskId; }});

$('#task-form').addEventListener('submit',async event=>{
  event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget));const message=$('#task-message');message.textContent='Saving...';
  try{await API.put(`/requests/${data.requestId}/status/${data.status}`);await API.post('/maintenance-updates',{request:{requestId:Number(data.requestId)},technician:{userId:technicianId},updateDescription:data.notes,updatedStatus:data.status});message.textContent='Progress updated successfully.';message.className='form-message success';event.currentTarget.notes.value='';await loadTasks();}catch(e){message.textContent=e.message;message.className='form-message';}
});

$('#profile-form').addEventListener('submit',async event=>{event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget));try{await API.put(`/users/${technicianId}`,{...technician,name:data.name,email:data.email,phone:data.phone,department:{departmentId:Number(data.departmentId)}});$('#profile-message').textContent='Profile updated successfully.';$('#profile-message').className='form-message success';await loadProfile();}catch(e){$('#profile-message').textContent=e.message;}});

document.querySelectorAll('.nav-link').forEach(btn=>btn.addEventListener('click',()=>showSection(btn.dataset.section)));
document.querySelectorAll('[data-logout]').forEach(btn=>btn.addEventListener('click',Auth.logout));
$('.menu-btn').addEventListener('click',()=>$('.sidebar').classList.toggle('open'));
$('.modal-close').addEventListener('click',()=>$('#task-modal').classList.remove('open'));
$('#refresh-tasks').addEventListener('click',()=>loadTasks().catch(e=>alert(e.message)));
$('#user-name').textContent=(localStorage.getItem('name')||'T').charAt(0).toUpperCase();
Promise.all([loadTasks(),loadProfile()]).catch(e=>alert(e.message));
