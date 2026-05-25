<%-- 
    Document   : editProduct
    Created on : 18 May 2025, 9:17:17 pm
    Author     : raziqaiman
--%>

<%@ page import="model.ProductStore, model.Product" %>
<%
    String name = request.getParameter("name");
    Product product = null;
    for (Product p : ProductStore.getProducts()) {
        if (p.getName().equals(name)) {
            product = p;
            break;
        }
    }
    if (product == null) {
        response.sendRedirect("productList.jsp");
        return;
    }
%>
<html>
<head>
    <title>Edit Product</title>
    <style>
        body { font-family: Arial; display: flex; justify-content: center; align-items: center; height: 100vh; background-color: #f4f4f4; }
        form { background: white; padding: 30px; border-radius: 10px; box-shadow: 0 0 10px rgba(0,0,0,0.1); width: 400px; }
        input, textarea, select { width: 100%; padding: 10px; margin: 10px 0; }
        input[type=submit] { background-color: #2196F3; color: white; border: none; cursor: pointer; }
        input[type=submit]:hover { background-color: #0b7dda; }
    </style>
</head>
<body>
    <form action="updateProduct" method="post" enctype="multipart/form-data">
        <h2>Edit Product</h2>
        <input type="hidden" name="oldName" value="<%= product.getName() %>">
        Name: <input type="text" name="name" value="<%= product.getName() %>" required><br>
        Category:
        <select name="category" required>
            <option value="Fashion" <%= "Fashion".equals(product.getCategory()) ? "selected" : "" %>>Fashion</option>
            <option value="Home & Living" <%= "Home & Living".equals(product.getCategory()) ? "selected" : "" %>>Home & Living</option>
            <option value="Beauty & Personal Care" <%= "Beauty & Personal Care".equals(product.getCategory()) ? "selected" : "" %>>Beauty & Personal Care</option>
            <option value="Electronics" <%= "Electronics".equals(product.getCategory()) ? "selected" : "" %>>Electronics</option>
        </select><br>
        Description: <textarea name="description" required><%= product.getDescription() %></textarea><br>
        Price: <input type="number" step="0.01" name="price" value="<%= product.getPrice() %>" required><br>
        Quantity: <input type="number" name="quantity" value="<%= product.getQuantity() %>" required><br>
        Image Preview:<br>
        <img src="<%= product.getImagePath() %>" width="150"><br><br>
        Upload New Image (optional): <input type="file" name="image"><br>
        <input type="submit" value="Update Product">
    </form>
</body>
</html>
