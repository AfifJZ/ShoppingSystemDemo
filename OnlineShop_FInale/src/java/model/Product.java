/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */
package model;

/**
 *
 * @author raziqaiman
 */

public class Product {
    private String name;
    private String category; // ✅ new
    private String description;
    private double price;
    private String imagePath;
    private int quantity;

    public Product(String name, String category, String description, double price, String imagePath, int quantity) {
        this.name = name;
        this.category = category;
        this.description = description;
        this.price = price;
        this.imagePath = imagePath;
        this.quantity = quantity;
    }

    public String getName() { return name; }
    public String getCategory() { return category; }
    public String getDescription() { return description; }
    public double getPrice() { return price; }
    public String getImagePath() { return imagePath; }
    public int getQuantity() { return quantity; }

    public void setCategory(String category) { this.category = category; }
    public void setQuantity(int quantity) { this.quantity = quantity; }
}
