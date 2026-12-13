// assets/js/cart.js
// Cart + Stripe Checkout, stored in localStorage.
// CHANGE (surgical): added 6.625% sales tax. Prices are UNCHANGED.
// Subtotal / Tax / Total are computed in integer cents so the number shown
// here matches the amount charged by Stripe to the cent (server.js uses the
// same formula). TAX_RATE below MUST stay in sync with TAX_RATE in server.js.

(function () {
  const cartKey = "ujala_kabab_cart_v1";
  localStorage.removeItem(cartKey);
  let cart = [];

  // ---- TAX CONFIG (keep in sync with server.js) ----
  const TAX_RATE = 0.06625; // 6.625% NJ sales tax
  const TAX_LABEL = "Tax (6.625%):";

  const cartBtn = document.getElementById("cart-btn");
  const cartOverlay = document.getElementById("cart-overlay");
  const cartPanel = document.getElementById("cart-panel");
  const cartCloseBtn = document.getElementById("cart-close-btn");
  const cartItemsEl = document.getElementById("cart-items");
  const cartSubtotalEl = document.getElementById("cart-subtotal");
  const cartCountEl = document.getElementById("cart-count");
  const checkoutBtn = document.getElementById("checkout-btn");

  // If this page doesn't have cart UI, do nothing
  if (
    !cartBtn ||
    !cartOverlay ||
    !cartPanel ||
    !cartCloseBtn ||
    !cartItemsEl ||
    !cartSubtotalEl ||
    !cartCountEl
  ) {
    return;
  }

  function loadCart() {
    try {
      const raw = localStorage.getItem(cartKey);
      cart = raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error("Error loading cart from localStorage:", e);
      cart = [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(cartKey, JSON.stringify(cart));
    } catch (e) {
      console.error("Error saving cart to localStorage:", e);
    }
  }

  function formatPrice(num) {
    return "$" + num.toFixed(2);
  }

  // ---- Money math in integer cents (avoids 0.1 + 0.2 float bugs) ----
  function centsOf(dollars) {
    return Math.round(Number(dollars) * 100);
  }
  function getSubtotalCents() {
    return cart.reduce((sum, item) => sum + centsOf(item.price) * item.quantity, 0);
  }

  function getItemCount() {
    return cart.reduce((sum, item) => sum + item.quantity, 0);
  }

  // ---- Inject Tax + Total rows once, next to the existing Subtotal row ----
  let taxEl = null;
  let totalEl = null;
  function ensureSummaryRows() {
    if (totalEl && document.body.contains(totalEl)) return;
    const existing = document.getElementById("cart-total");
    if (existing) {
      taxEl = document.getElementById("cart-tax");
      totalEl = existing;
      return;
    }
    const subtotalRow = cartSubtotalEl.closest(".cart-total-row") || cartSubtotalEl.parentElement;
    const summary = subtotalRow.parentElement;

    // Remove the vague "Taxes and fees may apply" note if present
    summary.querySelectorAll("p.body-4").forEach((p) => {
      if (/tax|fee/i.test(p.textContent)) p.remove();
    });

    const taxRow = document.createElement("div");
    taxRow.className = "cart-total-row";
    taxRow.innerHTML =
      '<span class="label-2">' + TAX_LABEL + '</span>' +
      '<span class="label-2" id="cart-tax">$0.00</span>';

    const totalRow = document.createElement("div");
    totalRow.className = "cart-total-row";
    totalRow.innerHTML =
      '<span class="label-2"><strong>Total:</strong></span>' +
      '<span class="label-2" id="cart-total"><strong>$0.00</strong></span>';

    subtotalRow.insertAdjacentElement("afterend", taxRow);
    taxRow.insertAdjacentElement("afterend", totalRow);

    taxEl = document.getElementById("cart-tax");
    totalEl = document.getElementById("cart-total");
  }

  function renderCart() {
    cartItemsEl.innerHTML = "";

    if (cart.length === 0) {
      cartItemsEl.innerHTML = '<li class="body-4">Your cart is empty.</li>';
    } else {
      cart.forEach((item, index) => {
        const li = document.createElement("li");
        li.className = "cart-item";
        li.innerHTML = `
          <div class="cart-item-details">
            <div class="cart-item-name">${item.name}</div>
            <div class="cart-item-meta">${formatPrice(item.price)} each</div>
          </div>
          <div class="cart-item-actions">
            <div class="cart-qty-controls">
              <button class="cart-qty-btn" data-action="decrease" data-index="${index}">-</button>
              <span class="cart-qty-value">${item.quantity}</span>
              <button class="cart-qty-btn" data-action="increase" data-index="${index}">+</button>
            </div>
            <div class="cart-item-meta">${formatPrice(item.price * item.quantity)}</div>
            <button class="cart-remove-btn" data-index="${index}">Remove</button>
          </div>
        `;
        cartItemsEl.appendChild(li);
      });
    }

    ensureSummaryRows();

    const subtotalCents = getSubtotalCents();
    const taxCents = Math.round(subtotalCents * TAX_RATE);
    const totalCents = subtotalCents + taxCents;

    cartSubtotalEl.textContent = formatPrice(subtotalCents / 100);
    if (taxEl) taxEl.textContent = formatPrice(taxCents / 100);
    if (totalEl) totalEl.innerHTML = "<strong>" + formatPrice(totalCents / 100) + "</strong>";
    cartCountEl.textContent = getItemCount();
  }

  function openCart() {
    cartOverlay.classList.add("open");
    cartPanel.classList.add("open");
  }

  function closeCart() {
    cartOverlay.classList.remove("open");
    cartPanel.classList.remove("open");
  }

  // Open / close
  cartBtn.addEventListener("click", function (e) {
    e.preventDefault();
    openCart();
  });

  cartCloseBtn.addEventListener("click", closeCart);
  cartOverlay.addEventListener("click", closeCart);

  // Universal add-to-cart handler (event delegation; works for dynamic buttons)
  document.addEventListener("click", function (e) {
    const btn = e.target.closest(".add-to-cart");
    if (!btn) return;

    const id = btn.dataset.id;
    const name = btn.dataset.name;
    const price = parseFloat(btn.dataset.price ?? "0");

    if (!id || !name || Number.isNaN(price)) {
      console.warn("Invalid cart item data:", { id, name, price: btn.dataset.price });
      return;
    }

    const existing = cart.find((item) => item.id === id);
    if (existing) {
      existing.quantity += 1;
    } else {
      cart.push({ id, name, price, quantity: 1 });
    }

    saveCart();
    renderCart();
    openCart();
  });

  // Quantity change & remove
  cartItemsEl.addEventListener("click", function (e) {
    const target = e.target;

    if (target.classList.contains("cart-qty-btn")) {
      const index = parseInt(target.dataset.index, 10);
      const action = target.dataset.action;
      const item = cart[index];
      if (!item) return;

      if (action === "increase") {
        item.quantity += 1;
      } else if (action === "decrease") {
        item.quantity -= 1;
        if (item.quantity <= 0) {
          cart.splice(index, 1);
        }
      }

      saveCart();
      renderCart();
    }

    if (target.classList.contains("cart-remove-btn")) {
      const index = parseInt(target.dataset.index, 10);
      if (!Number.isNaN(index)) {
        cart.splice(index, 1);
        saveCart();
        renderCart();
      }
    }
  });

  // Checkout -> send cart to backend (Stripe). Tax is added server-side.
  if (checkoutBtn) {
    checkoutBtn.addEventListener("click", async function () {
      if (cart.length === 0) {
        alert("Your cart is empty.");
        return;
      }

      try {
        const response = await fetch("/create-checkout-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: cart }),
        });

        if (!response.ok) {
          alert("Could not start checkout. Please try again or call the restaurant.");
          return;
        }

        const data = await response.json();

        if (data.url) {
          window.location = data.url; // Stripe Checkout
        } else {
          alert("Something went wrong with checkout.");
        }
      } catch (err) {
        console.error("Checkout error:", err);
        alert("Unable to connect to payment server. Please try again later.");
      }
    });
  }

  // Init
  loadCart();
  renderCart();
})();
