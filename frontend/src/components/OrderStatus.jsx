const STATUS = {
  pending: { label: 'Waiting for payment', className: 'bg-marigold-soft text-ink' },
  paid: { label: 'Paid', className: 'bg-ink text-white' },
  expired: { label: 'Expired', className: 'bg-mist text-ink-soft' },
  refunded: { label: 'Refunded', className: 'bg-saving-soft text-saving' },
}

// The coloured label on an order.
function OrderStatus({ status }) {
  const { label, className } = STATUS[status]
  return <span className={`rounded-full px-3 py-1 text-sm font-medium ${className}`}>{label}</span>
}

export default OrderStatus
