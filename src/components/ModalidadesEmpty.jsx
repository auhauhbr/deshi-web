import { Link } from 'react-router-dom'

export default function ModalidadesEmpty({ global, returnTo, returnState }) {
  if (global.loading) return <p className="catalog-status" role="status">Verificando o catálogo de modalidades…</p>
  if (global.error) return <div className="catalog-error">
    <p className="feedback error" role="alert">Não foi possível carregar o catálogo de modalidades. {global.error}</p>
    <button className="secondary-button compact-button" type="button" onClick={global.retry}>Recarregar catálogo</button>
  </div>
  if (!global.modalidades.length) return <div className="catalog-error">
    <p className="catalog-status" role="status">O catálogo de modalidades está vazio.</p>
    <button className="secondary-button compact-button" type="button" onClick={global.retry}>Atualizar catálogo</button>
  </div>
  return <>
    <p className="catalog-status">Você ainda não configurou suas modalidades de atuação.</p>
    <Link className="secondary-button compact-button" to="/modalidades" state={{ returnTo, returnState }}>Configurar modalidades</Link>
  </>
}
