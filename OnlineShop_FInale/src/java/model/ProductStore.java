/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */
package model;

/**
 *
 * @author raziqaiman
 */

import java.util.ArrayList;
import java.util.List;

public class ProductStore {
    public static List<Product> products = new ArrayList<>();

    public static void addProduct(Product p) {
        products.add(p);
    }

    public static void deleteProduct(String name) {
        products.removeIf(p -> p.getName().equals(name));
    }

    public static List<Product> getProducts() {
        return products;
    }
}
