// Returns only the products that match the search box and the category dropdown.
//
// products   - the full list of products (an array of objects)
// searchText - whatever the user typed in the search box (may be empty)
// category   - the selected category, or "All" for every category
export function filterProducts(products, searchText, category) {
 

   return products.filter((product) => {
    const matchesSearch = product.name.toLowerCase().includes(searchText.toLowerCase());
    const matchesCategory = category === "All" || product.category === category;

    return matchesSearch && matchesCategory;
  });
}
