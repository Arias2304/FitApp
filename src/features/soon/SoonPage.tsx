import { Icon, type IconName } from '../../components/Icon'
import { Header } from '../../components/ui'

export const SoonPage = ({ icon, title, text }: { icon: IconName; title: string; text: string }) => (
  <>
    <Header title={title} />
    <div className="soon"><Icon name={icon} size={56} /><h2>Próximamente</h2><p className="muted">{text}</p></div>
  </>
)
