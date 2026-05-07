document.addEventListener("DOMContentLoaded", () => {
  const orderButtons      = document.querySelectorAll('.open-order-modal');
  const modalEl           = document.getElementById('orderModal');
  const modal             = modalEl ? new bootstrap.Modal(modalEl) : null;
  const qtyWrapper        = document.getElementById("quantityWrapper");
  const qtyInputBox       = document.getElementById("orderQty");
  const packageWrapper    = document.getElementById("packageSelectWrapper");
  const packageSelect     = document.getElementById("packageSelect");
  const dynamicFields     = document.getElementById("dynamicFields");
  const totalPriceBox     = document.getElementById("modalTotalPrice");
  const qtyErrorBox       = document.getElementById("qtyError");
  const qtyDropdown       = document.getElementById("qtyDropdown");

  let currentSymbol = '$';
  let currentProductId = null;
  let lastQuoteReq = 0;

  // ✅ فك base64 إلى UTF-8 مضبوط
  const b64ToUtf8 = (str) => {
    if (!str) return '';
    try {
      return decodeURIComponent(escape(atob(str)));
    } catch (e) {
      try {
        const bytes = Uint8Array.from(atob(str), c => c.charCodeAt(0));
        return new TextDecoder('utf-8').decode(bytes);
      } catch (e2) {
        return '';
      }
    }
  };

  // ✅ دالة الليبل العائم
  const initFloating = (scope) => {
    const root = scope || document;
    root.querySelectorAll('.floating-control').forEach(function (el) {
      const wrapper = el.closest('.floating-group');
      if (!wrapper) return;

      function update() {
        if (el.value && String(el.value).trim() !== '') wrapper.classList.add('filled');
        else wrapper.classList.remove('filled');
      }

      el.addEventListener('focus', update);
      el.addEventListener('input', update);
      el.addEventListener('change', update);
      update();
    });
  };

  const toInt = (v, fallback = 0) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? n : fallback;
  };
const toFloat = (v, fallback = NaN) => {
  const s = String(v ?? '').trim().replace(',', '.'); // يدعم 5,5 كمان
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : fallback;
};

  // ✅ تحديث السعر بالبادج + الإجمالي (عرض فقط)
  const setPriceViewsText = (formattedText) => {
    const priceBadge = document.getElementById('modalProductPrice');
    if (priceBadge) priceBadge.innerHTML = `<span class="fw-bold">${formattedText}</span>`;

    if (totalPriceBox) {
      if (totalPriceBox.tagName === 'INPUT') totalPriceBox.value = formattedText;
      else totalPriceBox.textContent = formattedText;
    }
  };

  const setInvalidPriceView = () => {
    setPriceViewsText('!!!');
    const submitBtn = document.getElementById("submitOrder");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.classList.add('disabled');
    }
  };

  const clearQtyError = () => {
    if (qtyErrorBox) {
      qtyErrorBox.textContent = '';
      qtyErrorBox.style.display = 'none';
    }
    const submitBtn = document.getElementById("submitOrder");
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.classList.remove('disabled');
    }
  };

  const showQtyError = (msg) => {
    if (qtyErrorBox) {
      qtyErrorBox.textContent = msg || '';
      qtyErrorBox.style.display = msg ? 'block' : 'none';
    }
  };

  // ✅ جلب التسعير من السيرفر (المصدر الوحيد)
  const fetchQuote = async (productId, qty) => {
    if (!productId) return;

    const reqId = ++lastQuoteReq;

    const fd = new URLSearchParams();
    fd.set('product_id', String(productId));
    fd.set('quantity', String(qty));

    try {
      const res = await fetch('/api/price-quote.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
        body: fd.toString()
      });

      const data = await res.json();

      // إذا في طلب أحدث، تجاهل هاد (prevents race)
      if (reqId !== lastQuoteReq) return;

      if (!data || !data.ok) {
        setInvalidPriceView();
        showQtyError('الكمية غير ضمن المسموح');
        return;
      }

      clearQtyError();
      currentSymbol = data.symbol || currentSymbol;
      setPriceViewsText(data.formatted_total || ('0 ' + currentSymbol));

    } catch (e) {
      if (reqId !== lastQuoteReq) return;
      setInvalidPriceView();
      showQtyError('تعذر جلب السعر. جرّب مرة تانية.');
    }
  };

  // إغلاق قائمة الكميات عند الضغط خارجها
  document.addEventListener('click', (e) => {
    if (!qtyWrapper || !qtyDropdown) return;
    if (!qtyWrapper.contains(e.target)) qtyDropdown.classList.add('d-none');
  });

  if (modalEl) initFloating(modalEl);

  // فتح المودال
  orderButtons.forEach(button => {
    button.addEventListener('click', e => {
      e.preventDefault();
      if (!modal) return;

      const id        = button.dataset.id;
      const name      = button.dataset.name || '';
      const desc      = button.dataset.desc || '';
      const symbol    = button.dataset.symbol || '$';

      // custom_fields
      const fieldsEncoded = button.dataset.fields || '';
      const rawFields     = b64ToUtf8(fieldsEncoded);

      const type     = button.dataset.type || '';
      const min      = toInt(button.dataset.min, 1);
      const max      = toInt(button.dataset.max, Number.MAX_SAFE_INTEGER);
      const allowQty = (button.dataset.allowquantity === "1");

      currentProductId = id;
      currentSymbol = symbol;

      let qtyVals = [];
      try { qtyVals = JSON.parse(button.dataset.qtyvalues || '[]') || []; } catch { qtyVals = []; }

      const productIdInput  = document.getElementById('modalProductId');
      const productNameSpan = document.getElementById('modalProductName');
      const descEl          = document.getElementById('modalProductDesc');

      if (productIdInput)  productIdInput.value = id;
      if (productNameSpan) productNameSpan.innerText = name;
      if (descEl)          descEl.innerHTML = desc || '';

      clearQtyError();

      // reset qty input
      if (qtyInputBox) {
        qtyInputBox.oninput   = null;
        qtyInputBox.onchange  = null;
        qtyInputBox.onclick   = null;
        qtyInputBox.readOnly  = false;
        qtyInputBox.classList.remove('qty-readonly');
      }
      if (qtyDropdown) {
        qtyDropdown.classList.add('d-none');
        qtyDropdown.innerHTML = '';
      }

      if (qtyWrapper) qtyWrapper.classList.add("d-none");
      if (packageWrapper) packageWrapper.style.display = "none";

      // ===== أنواع المنتجات (تحكم UI فقط) =====
      if (qtyWrapper && qtyInputBox && type === "amount" && Number.isFinite(min) && Number.isFinite(max) && min > 0) {
        qtyWrapper.classList.remove("d-none");
        if (qtyDropdown) qtyDropdown.classList.add('d-none');

        qtyInputBox.min   = String(min);
        qtyInputBox.max   = String(max);
        qtyInputBox.value = String(min);

        const validateAndAskServer = () => {
let q = toFloat(qtyInputBox.value, NaN);
          if (!Number.isFinite(q)) {
            setInvalidPriceView();
            showQtyError('الكمية غير صحيحة');
            return;
          }
          if (q < min) {
            setInvalidPriceView();
            showQtyError(`يجب أن لا تقل الكمية عن ${min}`);
            return;
          }
          if (q > max) {
            setInvalidPriceView();
            showQtyError(`يجب أن لا تزيد الكمية عن ${max}`);
            return;
          }

          showQtyError('');
          fetchQuote(currentProductId, q);
        };

        qtyInputBox.oninput  = validateAndAskServer;
        qtyInputBox.onchange = validateAndAskServer;

        // أول عرض سعر
        fetchQuote(currentProductId, min);

      } else if (qtyWrapper && qtyInputBox && qtyDropdown && type === "specificPackage" && Array.isArray(qtyVals) && qtyVals.length) {
  qtyWrapper.classList.remove("d-none");
  if (packageWrapper) packageWrapper.style.display = "none";

  // 👈 هون صرنا نتعامل مع الكميات كـ float مو int
  const numericVals = qtyVals
    .map(v => parseFloat(v))
    .filter(v => Number.isFinite(v) && v > 0);

  numericVals.sort((a,b)=>a-b);
  const minQty = numericVals.length ? numericVals[0] : 1;


        qtyInputBox.readOnly = true;
        qtyInputBox.classList.add('qty-readonly');
        qtyInputBox.value = String(minQty);

        qtyDropdown.innerHTML = '';
        numericVals.forEach(val => {
          const opt = document.createElement('div');
          opt.className = 'qty-option';
          opt.textContent = String(val);
          opt.addEventListener('click', () => {
            qtyInputBox.value = String(val);
            qtyDropdown.classList.add('d-none');
            fetchQuote(currentProductId, val);
          });
          qtyDropdown.appendChild(opt);
        });

        qtyInputBox.onclick = () => {
          qtyDropdown.classList.toggle('d-none');
        };

        fetchQuote(currentProductId, minQty);

      } else if (allowQty && qtyWrapper && qtyInputBox) {
        qtyWrapper.classList.remove("d-none");
        if (qtyDropdown) qtyDropdown.classList.add('d-none');

        qtyInputBox.min   = "1";
        qtyInputBox.value = "1";

        const askServer = () => {
          let q = toInt(qtyInputBox.value, 1);
          if (q < 1) {
            q = 1;
            qtyInputBox.value = "1";
          }
          fetchQuote(currentProductId, q);
        };

        qtyInputBox.oninput  = askServer;
        qtyInputBox.onchange = askServer;

        fetchQuote(currentProductId, 1);

      } else {
        if (qtyWrapper) qtyWrapper.classList.add("d-none");
        if (qtyDropdown) qtyDropdown.classList.add('d-none');
        fetchQuote(currentProductId, 1);
      }

      // ===== حقول ديناميكية =====
      if (dynamicFields) dynamicFields.innerHTML = "";

      let fieldDefs = [];
      if (rawFields.trim().startsWith('[')) {
        try {
          const parsed = JSON.parse(rawFields);
          if (Array.isArray(parsed)) fieldDefs = parsed;
        } catch (e) { fieldDefs = []; }
      }

      const makeSlug = (label) => {
        return label.trim().toLowerCase()
          .replace(/[^\w\u0621-\u064A]+/g, '_')
          .replace(/^_+|_+$/g, '');
      };

      const makeId = (slug) => 'dyn_' + slug + '_' + Math.random().toString(36).slice(2, 8);

      if (dynamicFields) {
        if (fieldDefs.length > 0) {
          fieldDefs.forEach(f => {
            const label = (f.label || '').trim();
            if (!label) return;

            const fType  = (f.type || 'text').toLowerCase();
            const slug   = makeSlug(label);
            const name   = `custom_${slug}`; // ✅ دائماً custom_*, والباك إند ياخد أول واحد كـ player_id
            const fieldId = makeId(slug);

            if (fType === 'select' && Array.isArray(f.options) && f.options.length) {
              const wrapper = document.createElement('div');
              wrapper.className = 'mb-3 floating-group';

              const select = document.createElement('select');
              select.name = name;
              select.id = fieldId;
              select.className = 'form-select rounded-pill text-end floating-control';
              select.dataset.label = label;

              const defOpt = document.createElement('option');
              defOpt.value = '';
              defOpt.textContent = `اختر ${label}`;
              select.appendChild(defOpt);

              f.options.forEach(optLabel => {
                const opt = document.createElement('option');
                opt.value = optLabel;
                opt.textContent = optLabel;
                select.appendChild(opt);
              });

              const lbl = document.createElement('label');
              lbl.className = 'floating-label';
              lbl.setAttribute('for', fieldId);
              lbl.textContent = label;

              wrapper.appendChild(select);
              wrapper.appendChild(lbl);
              dynamicFields.appendChild(wrapper);
            } else {
              const wrapper = document.createElement('div');
              wrapper.className = 'mb-3 floating-group';

              const inp = document.createElement('input');
              inp.name = name;
              inp.id = fieldId;
              inp.type = 'text';
              inp.dataset.label = label;
              inp.className = 'form-control rounded-pill text-end floating-control';
              inp.autocomplete = 'off';

              const lbl = document.createElement('label');
              lbl.className = 'floating-label';
              lbl.setAttribute('for', fieldId);
              lbl.textContent = label;

              wrapper.appendChild(inp);
              wrapper.appendChild(lbl);
              dynamicFields.appendChild(wrapper);
            }
          });
        } else if (rawFields.trim() !== '') {
          rawFields.split(",").forEach(field => {
            const clean = field.trim();
            if (!clean) return;
            if (clean.toLowerCase().startsWith("الكمية")) return;

            const slug = makeSlug(clean);
            const name = `custom_${slug}`; // ✅ حتى بنمط النص البسيط
            const fieldId = makeId(slug);

            const wrapper = document.createElement("div");
            wrapper.className = "mb-3 floating-group";

            const inp = document.createElement("input");
            inp.name = name;
            inp.id = fieldId;
            inp.type = "text";
            inp.dataset.label = clean;
            inp.className = "form-control rounded-pill text-end floating-control";
            inp.autocomplete = 'off';

            const lbl = document.createElement('label');
            lbl.className = 'floating-label';
            lbl.setAttribute('for', fieldId);
            lbl.textContent = clean;

            wrapper.appendChild(inp);
            wrapper.appendChild(lbl);
            dynamicFields.appendChild(wrapper);
          });
        }
      }

      if (modalEl) initFloating(modalEl);

      const formBox    = document.getElementById('modalFormContent');
      const messageBox = document.getElementById('orderMessage');
      if (formBox) formBox.style.display = "block";
      if (messageBox) {
        messageBox.style.display = "none";
        messageBox.innerText = "";
      }

      modal.show();
    });
  });

  // تنفيذ الطلب (كما هو عندك)
  const submitBtnGlobal = document.getElementById("submitOrder");
  if (submitBtnGlobal) {
    submitBtnGlobal.addEventListener("click", () => {
      const submitBtn      = document.getElementById("submitOrder");
      const loader         = document.getElementById("loader-overlay");
      const productIdInput = document.getElementById("modalProductId");
      const messageBox     = document.getElementById("orderMessage");
      const formBox        = document.getElementById("modalFormContent");
      const dynamicInputs  = document.querySelectorAll("#dynamicFields input, #dynamicFields select");

      if (!submitBtn || !productIdInput || !messageBox || !formBox) return;
      if (submitBtn.disabled) return;

      // فحص الحقول المطلوبة
      for (const input of dynamicInputs) {
        let value = String(input.value || '').trim();

        if (value === '') {
          const labelText = input.dataset.label || input.name;
          messageBox.style.display = "block";
          messageBox.innerHTML = `يرجى إكمال المعلومات: ${labelText}`;
          return;
        }
      }

      submitBtn.disabled = true;
      submitBtn.innerText = "جاري التنفيذ...";
      submitBtn.classList.add('btn-secondary');
      if (loader) loader.style.display = 'flex';

      const startTime = Date.now();

      let quantity = 1;
if (qtyWrapper && !qtyWrapper.classList.contains('d-none') && qtyInputBox) {
  quantity = qtyInputBox.value || '1';
}


      messageBox.style.display = "block";
      messageBox.innerText     = "جاري تنفيذ الطلب...";

      const dynamicData = Array.from(dynamicInputs)
        .map(input => `${encodeURIComponent(input.name)}=${encodeURIComponent(input.value)}`)
        .join('&');

      const fullData =
        `product_id=${encodeURIComponent(productIdInput.value)}&quantity=${encodeURIComponent(quantity)}&${dynamicData}`;

      fetch("/api/order-handler.php", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: fullData
      })
      .then(res => res.text())
      .then(response => {
        const elapsed = Date.now() - startTime;
        const waitTime = Math.max(0, 3000 - elapsed);
        setTimeout(() => {
          if (loader) loader.style.display = 'none';
          submitBtn.disabled = false;
          submitBtn.innerText = "شراء";
          submitBtn.classList.remove('btn-secondary');

          formBox.style.display    = "none";
          messageBox.style.display = "block";
          messageBox.innerHTML     = response;
        }, waitTime);
      })
      .catch(() => {
        const elapsed = Date.now() - startTime;
        const waitTime = Math.max(0, 3000 - elapsed);
        setTimeout(() => {
          if (loader) loader.style.display = 'none';
          submitBtn.disabled = false;
          submitBtn.innerText = "شراء";
          submitBtn.classList.remove('btn-secondary');

          formBox.style.display    = "none";
          messageBox.style.display = "block";
          messageBox.innerText     = "❌ حدث خطأ أثناء تنفيذ الطلب.";
        }, waitTime);
      });
    });
  }

  // فلترة البحث
  // فلترة البحث
  const searchInput = document.getElementById("searchInput");
  if (searchInput) {
    searchInput.addEventListener("input", function () {
      const term = (this.value || "").toLowerCase();

      // ✅ كل الأعمدة (سواء كانت منتجات أو فئات فرعية)
      const cards = document.querySelectorAll(".category-product-wrapper > div");

      cards.forEach((card) => {
        const text = card.innerText.toLowerCase();
        const match = text.includes(term);

        // فضي السطر = رجّع القيمة الافتراضية من الـ CSS
        card.style.display = match ? "" : "none";
      });
    });
  }


  // توجيه غير المسجلين
  document.querySelectorAll('.product-box .card:not(.open-order-modal)').forEach(card => {
    card.addEventListener('click', function(e) {
      const href = card.getAttribute('href') || '';
      if (href.includes('cat=')) return;
      e.preventDefault();
      window.location.href = "/login.php";
    });
  });

});
