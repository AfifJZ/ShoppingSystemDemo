<%-- 
    Document   : lowStock
    Created on : 18 May 2025, 9:28:39 pm
    Author     : raziqaiman
--%>

<%@ page import="java.util.*,model.ProductStore,model.Product" %>
<html>
<head>
    <title>Low Stock Products</title>
    <style>
        body { font-family: Arial; background-color: #fff3cd; text-align: center; padding-top: 50px; }
        table { margin: auto; border-collapse: collapse; width: 80%; background-color: white; }
        th, td { padding: 12px; border: 1px solid #ddd; }
        th { background-color: #ff9800; color: white; }
    </style>
</head>
<body>
    <h2>Low Stock Products (Less than 5)</h2>
    <table>
        <tr><th>Name</th><th>Quantity</th><th>Action</th></tr>
        <%
            for (Product p : ProductStore.getProducts()) {
                if (p.getQuantity() < 5) {
        %>
        <tr>
            <td><%= p.getName() %></td>
            <td><%= p.getQuantity() %></td>
            <td><a href="editProduct.jsp?name=<%= p.getName() %>">Restock</a></td>
        </tr>
        <% }} %>
    </table>
    <br>
    <a href="index.jsp">Back to Admin Page</a>
</body>
</html>
