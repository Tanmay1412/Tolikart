// The site's line icons. They're decoration: the button or link next to them has
// the real label, so screen readers skip the picture.
function Icon({ children, className = 'size-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  )
}

export const SearchIcon = (props) => (
  <Icon {...props}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4.5 4.5" />
  </Icon>
)

export const HomeIcon = (props) => (
  <Icon {...props}>
    <path d="M4 11 12 4l8 7v8.5a.5.5 0 0 1-.5.5H15v-6H9v6H4.5a.5.5 0 0 1-.5-.5z" />
  </Icon>
)

export const CategoriesIcon = (props) => (
  <Icon {...props}>
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
    <circle cx="16.75" cy="16.75" r="3.25" />
  </Icon>
)

export const CartIcon = (props) => (
  <Icon {...props}>
    <path d="M5 9h14l-1.2 9.6a1.5 1.5 0 0 1-1.5 1.4H7.7a1.5 1.5 0 0 1-1.5-1.4z" />
    <path d="M9 9V7a3 3 0 0 1 6 0v2" />
  </Icon>
)

export const ProfileIcon = (props) => (
  <Icon {...props}>
    <circle cx="12" cy="8.5" r="4" />
    <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
  </Icon>
)

export const OrdersIcon = (props) => (
  <Icon {...props}>
    <path d="M6 4h12v16l-3-2-3 2-3-2-3 2z" />
    <path d="M9.5 9h5M9.5 13h5" />
  </Icon>
)

export const ArrowDownIcon = (props) => (
  <Icon {...props}>
    <path d="m6 9.5 6 6 6-6" />
  </Icon>
)
