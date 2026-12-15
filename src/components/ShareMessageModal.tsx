import { InviteAppModal } from './InviteAppModal'

export interface ShareMessageModalProps {
  isOpen: boolean
  title?: string
  headline?: string
  recipientName?: string
  recipientEmail?: string
  emailSubject?: string
  initialMessage?: string
  onClose: () => void
}

/** No SWR Compras, o envio usa o diálogo de convite (WhatsApp, compartilhar, QR do app). */
export function ShareMessageModal(props: ShareMessageModalProps) {
  return <InviteAppModal {...props} />
}
