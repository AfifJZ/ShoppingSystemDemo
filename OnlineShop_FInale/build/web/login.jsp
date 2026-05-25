<%-- 
    Document   : login
    Created on : 20 May 2025, 6:15:02 am
    Author     : User
--%>

<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8"%>
<%@ page import="java.sql.*" %>
<%
  String message = "";
  String role = request.getParameter("role");
  String username = request.getParameter("username");
  String password = request.getParameter("password");

  if (username != null && password != null && role != null) {
    Connection conn = null;
    PreparedStatement ps = null;
    ResultSet rs = null;

    try {
      // Load the MySQL JDBC driver
      Class.forName("com.mysql.cj.jdbc.Driver");

      // Connect to the database (change URL, user, password accordingly)
      String dbURL = "jdbc:mysql://localhost:3306/shopping_db?useSSL=false&serverTimezone=UTC";
      String dbUser = "root";
      String dbPass = "";
      conn = DriverManager.getConnection(dbURL, dbUser, dbPass);

      // Prepare SQL to check username, password, and role
      String sql = "SELECT * FROM users WHERE username = ? AND password = ? AND role = ?";
      ps = conn.prepareStatement(sql);
      ps.setString(1, username);
      ps.setString(2, password);
      ps.setString(3, role);

      rs = ps.executeQuery();

      if (rs.next()) {
        // Credentials valid
        if ("admin".equals(role)) {
          response.sendRedirect("index.jsp");
        } else {
          response.sendRedirect("homepage.jsp");
        }
        return;
      } else {
        message = "❌ Invalid " + role + " credentials";
      }

    } catch (Exception e) {
      message = "Error during login: " + e.getMessage();
    } finally {
      try { if (rs != null) rs.close(); } catch(Exception e) {}
      try { if (ps != null) ps.close(); } catch(Exception e) {}
      try { if (conn != null) conn.close(); } catch(Exception e) {}
    }
  }
%>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Login | Online Shopping</title>
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: 'Segoe UI', sans-serif;
      background: linear-gradient(to right, #f8f9fa, #e0f7fa);
      height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .login-container {
      background: white;
      padding: 2.5rem;
      border-radius: 16px;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.15);
      width: 320px;
      text-align: center;
    }
    .login-container h2 {
      margin-bottom: 1.5rem;
      color: #333;
    }
    form {
      display: flex;
      flex-direction: column;
    }
    label {
      text-align: left;
      margin: 0.5rem 0 0.25rem;
      font-weight: bold;
      color: #444;
    }
    input, select {
      padding: 0.6rem;
      border: 1px solid #ccc;
      border-radius: 8px;
      margin-bottom: 1rem;
      font-size: 1rem;
    }
    button {
      background-color: #00796b;
      color: white;
      border: none;
      padding: 0.75rem;
      border-radius: 8px;
      cursor: pointer;
      font-size: 1rem;
      transition: background-color 0.3s ease;
    }
    button:hover {
      background-color: #004d40;
    }
    #message {
      margin-top: 1rem;
      font-weight: bold;
      color: red;
    }
  </style>
</head>
<body>
  <div class="login-container">
    <h2>Welcome Back</h2>
    <form method="post">
      <label for="role">Login As</label>
      <select name="role" id="role" required>
        <option value="user">User</option>
        <option value="admin">Admin</option>
      </select>

      <label for="username">Username</label>
      <input type="text" name="username" id="username" required />

      <label for="password">Password</label>
      <input type="password" name="password" id="password" required />

      <button type="submit">Login</button>
      <p id="message"><%= message %></p>
    </form>
  </div>
</body>
</html>

