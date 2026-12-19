// The search box and category dropdown.
// This component doesn't own the values: App keeps them in state and passes
// them in as props, plus functions to call when the user changes something.
function SearchFilters({ searchText, onSearchChange, category, onCategoryChange, categories }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <input
        type="text"
        value={searchText}
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder="Search products..."
        className="flex-1 rounded-lg border border-gray-300 bg-white px-4 py-2 focus:border-emerald-600 focus:outline-none"
      />

      <select
        value={category}
        onChange={(event) => onCategoryChange(event.target.value)}
        className="rounded-lg border border-gray-300 bg-white px-4 py-2 focus:border-emerald-600 focus:outline-none"
      >
        {categories.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
    </div>
  )
}

export default SearchFilters
