const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('file-input');
const browse = document.getElementById('browse');
const statusEl = document.getElementById('status');
const preview = document.getElementById('preview');
const previewImg = document.getElementById('preview-img');
const results = document.getElementById('results');

function setStatus(kind, message){
  statusEl.className = `status ${kind}`;
  statusEl.textContent = message;
}

function clearResults(){
  results.innerHTML = '';
  results.hidden = true;
}

function handleFiles(files){
  if(!files || !files.length) return;
  const file = files[0];
  const form = new FormData();
  form.append('image', file);
  setStatus('info', 'Uploading and analyzing...');
  clearResults();
  fetch('/predict', { method:'POST', body: form })
    .then(r => r.json())
    .then(data => {
      if(!data.ok){
        setStatus('error', data.error || 'Prediction failed.');
        return;
      }
      if(data.nonSkin){
        setStatus('warning', data.message || 'Non-skin image.');
        preview.hidden = true;
        return;
      }
      // Preview
      if(data.preview){
        previewImg.src = 'data:image/png;base64,' + data.preview;
        preview.hidden = false;
      }
      // Results
      results.innerHTML = '';
      (data.results || []).forEach(r => {
        const card = document.createElement('div');
        card.className = 'result-card';
        const title = document.createElement('h3');
        title.textContent = r.model;
        const cls = document.createElement('div');
        cls.textContent = r.predictedClass;
        const conf = document.createElement('div');
        conf.className = 'conf';
        conf.textContent = `Confidence: ${r.confidence.toFixed(2)}%`;
        card.appendChild(title);
        card.appendChild(cls);
        card.appendChild(conf);
        if(r.overlay){
          const img = document.createElement('img');
          img.className = 'overlay';
          img.src = 'data:image/png;base64,' + r.overlay;
          card.appendChild(img);
        }
        results.appendChild(card);
      });
      results.hidden = false;
      setStatus('success', 'Prediction completed.');
    })
    .catch(() => setStatus('error', 'Network error.'));
}

dropzone.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('dragover'); });
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
dropzone.addEventListener('drop', e => {
  e.preventDefault();
  dropzone.classList.remove('dragover');
  handleFiles(e.dataTransfer.files);
});

browse.addEventListener('click', () => fileInput.click());
dropzone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => handleFiles(fileInput.files));


