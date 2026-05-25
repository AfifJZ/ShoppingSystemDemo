<%-- 
    Document   : productList
    Created on : 18 May 2025, 8:48:45 pm
    Author     : raziqaiman
--%>

<%@ page import="java.util.*,model.ProductStore,model.Product" %>
<html>
<head>
    <title>Product List</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            background-color: #f4f4f4;
            text-align: center;
            margin-top: 50px;
        }
        table {
            margin: 0 auto;
            border-collapse: collapse;
            width: 95%;
            background-color: white;
            box-shadow: 0 0 10px rgba(0,0,0,0.1);
        }
        th, td {
            padding: 12px;
            border: 1px solid #ddd;
        }
        th {
            background-color: #4CAF50;
            color: white;
        }
        img {
            max-width: 100px;
        }
        .button {
            display: inline-block;
            margin-top: 20px;
            padding: 10px 20px;
            background-color: #2196F3;
            color: white;
            text-decoration: none;
            border-radius: 5px;
        }
        .button:hover {
            background-color: #0b7dda;
        }
        .action-link {
            margin: 0 5px;
            padding: 5px 10px;
            border-radius: 3px;
            text-decoration: none;
        }
        .edit { background-color: #ffc107; color: black; }
        .delete { background-color: #f44336; color: white; }
        .edit:hover { background-color: #e0a800; }
        .delete:hover { background-color: #c62828; }
    </style>
</head>
<body>
    <h2>All Products</h2>

    <!-- Search and Filter -->
    <form method="get" action="productList.jsp" style="margin-bottom: 20px;">
        Search by name: 
        <input type="text" name="search" value="<%= request.getParameter("search") == null ? "" : request.getParameter("search") %>">
        Filter by category:
        <select name="category">
            <option value="">All</option>
            <option value="Fashion" <%= "Fashion".equals(request.getParameter("category")) ? "selected" : "" %>>Fashion</option>
            <option value="Home & Living" <%= "Home & Living".equals(request.getParameter("category")) ? "selected" : "" %>>Home & Living</option>
            <option value="Beauty & Personal Care" <%= "Beauty & Personal Care".equals(request.getParameter("category")) ? "selected" : "" %>>Beauty & Personal Care</option>
            <option value="Electronics" <%= "Electronics".equals(request.getParameter("category")) ? "selected" : "" %>>Electronics</option>
        </select>
        <input type="submit" value="Apply">
    </form>

    <table>
        <tr>
            <th>Image</th>
            <th>Name</th>
            <th>Category</th>
            <th>Description</th>
            <th>Price (RM)</th>
            <th>Quantity</th>
            <th>Actions</th>
        </tr>
        <%
            String keyword = request.getParameter("search");
            String filterCat = request.getParameter("category");

            List<Product> products = ProductStore.getProducts();
            for (Product p : products) {
                boolean match = true;

                if (keyword != null && !keyword.isEmpty()) {
                    if (!p.getName().toLowerCase().contains(keyword.toLowerCase())) {
                        match = false;
                    }
                }

                if (filterCat != null && !filterCat.isEmpty()) {
                    if (!p.getCategory().equalsIgnoreCase(filterCat)) {
                        match = false;
                    }
                }

                if (!match) continue;
        %>
        <tr>
            <td><img src="<%= p.getImagePath() %>" /></td>
            <td><%= p.getName() %></td>
            <td><%= p.getCategory() %></td>
            <td><%= p.getDescription() %></td>
            <td><%= String.format("%.2f", p.getPrice()) %></td>
            <td><%= p.getQuantity() %></td>
            <td>
                <a class="action-link edit" href="editProduct.jsp?name=<%= p.getName() %>">Edit</a>
                <a class="action-link delete" href="deleteProduct?name=<%= p.getName() %>">Delete</a>
            </td>
        </tr>
        <% } %>
    </table>

    <a href="index.jsp" class="button">Back to Admin Page</a>
    <br>
    <a href="lowStock.jsp" class="button" style="background-color:#f39c12">Low Stock Alert</a>
</body>
</html>

