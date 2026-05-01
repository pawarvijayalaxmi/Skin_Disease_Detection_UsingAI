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
  fetch(PREDICT_ENDPOINT, { method:'POST', body: form })
    .then(r => r.json())
    .then(data => {
      if(!data.ok){
        setStatus('error', data.error || 'Prediction failed.');
        return;
      }
      if(data.nonSkin){
        let msg = data.message || 'Non-skin image.';
        if(data.validation_confidence){
          msg += ` (Validation confidence: ${data.validation_confidence}%)`;
        }
        setStatus('warning', msg);
        preview.hidden = true;
        
        // Show validation details if available
        if(data.validation_reason){
          results.innerHTML = `
            <div class="result-card" style="background: #fff3cd; border-left: 4px solid #ffc107;">
              <h3 style="color: #856404;">⚠️ Image Validation Failed</h3>
              <div style="margin: 10px 0; color: #856404;">
                <strong>Reason:</strong> ${data.validation_reason}
              </div>
              <div style="margin: 10px 0; font-size: 0.9em; color: #666;">
                Please upload a clear image of human skin for accurate disease detection.
              </div>
            </div>
          `;
          results.hidden = false;
        }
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
        
        // Add warning color coding
        if(r.warning === 'LOW_CONFIDENCE'){
          card.style.borderLeft = '4px solid #dc3545';
        } else if(r.warning === 'MODERATE_CONFIDENCE'){
          card.style.borderLeft = '4px solid #ffc107';
        } else {
          card.style.borderLeft = '4px solid #28a745';
        }
        
        const title = document.createElement('h3');
        title.textContent = r.model;
        
        const cls = document.createElement('div');
        cls.style.fontSize = '1.2em';
        cls.style.fontWeight = 'bold';
        cls.style.margin = '10px 0';
        cls.textContent = r.predictedClass;
        
        const conf = document.createElement('div');
        conf.className = 'conf';
        conf.textContent = `Confidence: ${r.confidence.toFixed(2)}%`;
        
        card.appendChild(title);
        card.appendChild(cls);
        card.appendChild(conf);
        
        // Add uncertainty warning
        if(r.isUncertain){
          const warning = document.createElement('div');
          warning.style.background = '#fff3cd';
          warning.style.color = '#856404';
          warning.style.padding = '8px';
          warning.style.borderRadius = '4px';
          warning.style.margin = '10px 0';
          warning.style.fontSize = '0.9em';
          warning.innerHTML = `⚠️ <strong>${r.warning || 'UNCERTAIN'}</strong>`;
          card.appendChild(warning);
        }
        
        // Add recommendation
        if(r.recommendation){
          const rec = document.createElement('div');
          rec.style.background = '#d1ecf1';
          rec.style.color = '#0c5460';
          rec.style.padding = '8px';
          rec.style.borderRadius = '4px';
          rec.style.margin = '10px 0';
          rec.style.fontSize = '0.85em';
          rec.innerHTML = `💡 ${r.recommendation}`;
          card.appendChild(rec);
        }
        
        // Add model agreement indicator
        if(r.modelAgreement === 'DISAGREEMENT'){
          const agree = document.createElement('div');
          agree.style.background = '#f8d7da';
          agree.style.color = '#721c24';
          agree.style.padding = '6px';
          agree.style.borderRadius = '4px';
          agree.style.margin = '8px 0';
          agree.style.fontSize = '0.85em';
          agree.innerHTML = '⚠️ Models disagree - reliability may be lower';
          card.appendChild(agree);
        }
        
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


