const STATUS = {
  pending: { label: 'Waiting for payment', className: 'bg-amber-50 text-amber-800' },
  paid: { label: 'Paid', className: 'bg-emerald-50 text-emerald-700' },
  expired: { label: 'Expired', className: 'bg-gray-100 text-gray-600' },
  refunded: { label: 'Refunded', className: 'bg-sky-50 text-sky-800' },
}

// The coloured label on an order.
function OrderStatus({ status }) {
  const { label, className } = STATUS[status]
  return <span className={`rounded-full px-3 py-1 text-sm font-medium ${className}`}>{label}</span>
}

export default OrderStatus
