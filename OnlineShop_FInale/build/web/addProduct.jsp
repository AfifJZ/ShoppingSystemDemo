<%-- 
    Document   : addProduct
    Created on : 18 May 2025, 8:48:25 pm
    Author     : raziqaiman
--%>

<html>
<head>
    <title>Add Product</title>
    <style>
        body { font-family: Arial, sans-serif; background-color: #f4f4f4; display: flex; justify-content: center; align-items: center; height: 100vh; }
        form { background: white; padding: 30px; border-radius: 10px; box-shadow: 0 0 10px rgba(0,0,0,0.1); }
        input, textarea, select { width: 100%; padding: 10px; margin: 10px 0; }
        input[type=submit] { background-color: #4CAF50; color: white; border: none; cursor: pointer; }
        input[type=submit]:hover { background-color: #45a049; }
    </style>
</head>
<body>
    <form action="addProduct" method="post" enctype="multipart/form-data">
        <h2>Add Product</h2>
        Name: <input type="text" name="name" required><br>
        Category:
        <select name="category" required>
            <option value="">Select Category</option>
            <option value="Fashion">Fashion</option>
            <option value="Home & Living">Home & Living</option>
            <option value="Beauty & Personal Care">Beauty & Personal Care</option>
            <option value="Electronics">Electronics</option>
        </select><br>
        Description: <textarea name="description" required></textarea><br>
        Price: <input type="number" step="0.01" name="price" required><br>
        Quantity: <input type="number" name="quantity" required><br>
        Image: <input type="file" name="image" required><br>
        <input type="submit" value="Add Product">
    </form>
</body>
</html>

