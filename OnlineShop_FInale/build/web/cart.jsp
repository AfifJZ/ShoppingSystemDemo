<%-- 
    Document   : cart
    Created on : 20 May 2025, 6:35:51 am
    Author     : User
--%>

<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8"%>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Cart | Online Shopping</title>
  <link rel="stylesheet" href="style.css">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" />
  <style>
    #cart-count {
      background: red;
      color: white;
      border-radius: 50%;
      padding: 2px 8px;
      font-size: 12px;
      vertical-align: top;
      margin-left: 5px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="navbar">
      <div class="logo">
        <img src="images/logo4.png" width="150" alt="Logo" />
      </div>
      <nav>
        <ul id="MenuItems">
          <li><a href="homepage.jsp">Home</a></li>
          <li><a href="product.jsp">Product</a></li>
          <li><a href="#">About</a></li>
          <li><a href="#">Contact</a></li>
          <li><a href="login.jsp">Account</a></li>
        </ul>
        <img src="images/cart.png" width="30" height="30" alt="Cart Icon" />
        <span id="cart-count">0</span>
        <img src="images/menu.png" class="menu-icon" onclick="menutoggle()" />
      </nav>
    </div>
  </div>

  <div class="small-container cart-page">
    <table id="cartTable">
      <thead>
        <tr>
          <th>Product</th>
          <th>Quantity</th>
          <th>Subtotal</th>
        </tr>
      </thead>
      <tbody></tbody>
    </table>

    <div class="total-price">
      <table>
        <tr><td>Subtotal</td><td id="subtotal">RM 0.00</td></tr>
        <tr><td>Tax (5%)</td><td id="tax">RM 0.00</td></tr>
        <tr><td>Total</td><td id="total">RM 0.00</td></tr>
      </table>
    </div>

    <div style="text-align:right;margin:20px 0;">
      <button class="button" id="checkoutBtn">Buy Now</button>
    </div>
  </div>

  <script>
    const MenuItems = document.getElementById("MenuItems");
    MenuItems.style.maxHeight = "0px";
    function menutoggle() {
      MenuItems.style.maxHeight = MenuItems.style.maxHeight === "0px" ? "200px" : "0px";
    }

    function updateCartCount() {
      const cart = JSON.parse(localStorage.getItem("cart")) || [];
      const totalQty = cart.reduce((sum, item) => sum + item.quantity, 0);
      document.getElementById("cart-count").textContent = totalQty;
    }

    document.addEventListener("DOMContentLoaded", () => {
      updateCartCount();
      const cart = JSON.parse(localStorage.getItem("cart")) || [];
      const tbody = document.querySelector("#cartTable tbody");
      const subtotalElem = document.getElementById("subtotal");
      const taxElem = document.getElementById("tax");
      const totalElem = document.getElementById("total");

      function formatRM(num) {
        return "RM " + num.toFixed(2);
      }

      function updateTotals() {
        let subtotal = 0;
        document.querySelectorAll(".cart-item").forEach(row => {
          const price = parseFloat(row.dataset.price);
          const qty = parseInt(row.querySelector("input").value);
          const sub = price * qty;
          row.querySelector(".subtotal").innerText = formatRM(sub);
          subtotal += sub;
        });
        const tax = subtotal * 0.05;
        const total = subtotal + tax;
        subtotalElem.innerText = formatRM(subtotal);
        taxElem.innerText = formatRM(tax);
        totalElem.innerText = formatRM(total);
      }

      cart.forEach(item => {
        const row = document.createElement("tr");
        row.classList.add("cart-item");
        row.dataset.price = item.price;
        row.innerHTML = `
        <td>
            <div class="cart-info">
              <img src="${item.image}" alt="${item.name}" />
              <div>
                <p>${item.name}</p>
                <small>Price: RM ${item.price.toFixed(2)}</small><br />
                <a href="#" class="remove">Remove</a>
              </div>
            </div>
          </td>
          <td><input type="number" value="${item.quantity}" min="1"></td>
          <td class="subtotal">RM \${(item.price * item.quantity).toFixed(2)}</td>
      ` ;

        tbody.appendChild(row);

        row.querySelector("input").addEventListener("change", function () {
          const newQty = parseInt(this.value);
          const name = row.querySelector("p").innerText;
          const found = cart.find(p => p.name === name);
          if (found) found.quantity = newQty;
          localStorage.setItem("cart", JSON.stringify(cart));
          updateTotals();
          updateCartCount();
        });

        row.querySelector(".remove").addEventListener("click", function (e) {
          e.preventDefault();
          const name = row.querySelector("p").innerText;
          const updatedCart = cart.filter(p => p.name !== name);
          localStorage.setItem("cart", JSON.stringify(updatedCart));
          row.remove();
          updateTotals();
          updateCartCount();
        });
      });

      updateTotals();

      document.getElementById("checkoutBtn").addEventListener("click", () => {
        alert("🎉 Thank you for your purchase!");
        localStorage.removeItem("cart");
        location.reload();
      });
    });
  </script>
</body>
</html>
