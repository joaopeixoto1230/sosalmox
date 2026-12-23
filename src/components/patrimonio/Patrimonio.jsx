import { useState, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useCollection } from '../../hooks/useFirestore'
import { useAuth } from '../../contexts/AuthContext'
import { temPermissao, MODULOS } from '../../utils/permissions'
import { statusGeradorLabel, statusGeradorCor } from '../../utils/formatters'
import GGCard from './GGCard'
import NovoGeradorModal from './NovoGeradorModal'
import { grupoPorChave } from './gruposFrota'
import { gerarListaFrota } from '../../utils/listaFrota'

const STATUS_OPCOES = ['Todos', 'Disponível', 'Em Evento', 'Em Locação', 'Sublocado', 'Manutenção', 'Defeito']
const STATUS_MAP = { 'Disponível': 'disponivel', 'Em Evento': 'em_evento', 'Em Locação': 'locacao', 'Sublocado': 'sublocado', 'Manutenção': 'manutencao', 'Defeito': 'defeito' }

export default function Patrimonio() {
  const navigate = useNavigate()
  const [paramsURL] = useSearchParams()
  const { tipoPerfil } = useAuth()
  const { dados: geradores, carregando } = useCollection('geradores')
  const [busca, setBusca] = useState('')
  const [statusFiltro, setStatusFiltro] = useState('Todos')
  // `?grupo=emuso` vem do clique na rosca da frota, no painel. É um recorte de
  // VÁRIOS status ao mesmo tempo, coisa que os botões (um status por vez) não
  // conseguem expressar — por isso vive à parte, com um aviso na tela.
  // Só o valor inicial: daí em diante quem manda é o que o usuário clicar.
  const [grupo, setGrupo] = useState(() => grupoPorChave(paramsURL.get('grupo')))
  const [vista, setVista] = useState('grid')
  const [modalNovo, setModalNovo] = useState(false)

  // Escolher um status é sair do recorte do painel: os dois juntos dariam uma
  // lista vazia sem explicação (ex.: grupo "Indisponíveis" + status "Disponível").
  function escolherStatus(s) {
    setStatusFiltro(s)
    setGrupo(null)
  }

  const podeAdministrar = temPermissao(tipoPerfil, MODULOS.GERADORES) && tipoPerfil !== 'franca'

  const ativos = useMemo(() => geradores.filter(g => g.ativo !== false && g.status !== 'inativo'), [geradores])

  const filtrados = useMemo(() => {
    return ativos.filter(g => {
      if (grupo && !grupo.estados.includes(g.status)) return false
      if (statusFiltro !== 'Todos' && g.status !== STATUS_MAP[statusFiltro]) return false
      if (busca) {
        const q = busca.toLowerCase()
        return g.codigo?.toLowerCase().includes(q) || g.potencia?.toLowerCase().includes(q) || g.marca?.toLowerCase().includes(q)
      }
      return true
    }).sort((a, b) => {
      const na = parseInt(a.codigo?.replace(/\D/g, '') || '0')
      const nb = parseInt(b.codigo?.replace(/\D/g, '') || '0')
      return na - nb
    })
  }, [ativos, busca, statusFiltro, grupo])

  // O papel tem que dizer o que está nele: se a tela está filtrada, o
  // documento sai com o mesmo recorte e o cabeçalho explica qual.
  const recorteAtual = useMemo(() => {
    const partes = []
    if (grupo) partes.push(grupo.label)
    if (statusFiltro !== 'Todos') partes.push(statusFiltro)
    if (busca.trim()) partes.push(`busca "${busca.trim()}"`)
    return partes.join(' · ')
  }, [grupo, statusFiltro, busca])

  const stats = useMemo(() => ({
    total: ativos.length,
    disponiveis: ativos.filter(g => g.status === 'disponivel').length,
    emEvento: ativos.filter(g => g.status === 'em_evento').length,
    emLocacao: ativos.filter(g => g.status === 'locacao').length,
    sublocados: ativos.filter(g => g.status === 'sublocado').length,
    emManutencao: ativos.filter(g => g.status === 'manutencao').length,
    comDefeito: ativos.filter(g => g.temDefeito).length,
  }), [ativos])

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-black">Patrimônio de Geradores</h1>
          <p className="text-gray-500 text-sm mt-1">Frota completa com {stats.total} geradores.</p>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <button
            onClick={() => gerarListaFrota(filtrados, recorteAtual)}
            disabled={filtrados.length === 0}
            className="btn-secondary text-sm gap-2 disabled:opacity-50"
            title="Gerar a lista para imprimir ou salvar em PDF"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            Lista em PDF
          </button>
          {podeAdministrar && (
            <>
              <button onClick={() => navigate('/manutencao/nova')} className="btn-secondary text-sm">
                + Nova OS
              </button>
              <button onClick={() => setModalNovo(true)} className="btn-primary text-sm">
                + Novo gerador
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total geral', valor: stats.total, cor: 'bg-blue-50 text-blue-700', filtro: 'Todos' },
          { label: 'Disponíveis', valor: stats.disponiveis, cor: 'bg-green-50 text-green-700', filtro: 'Disponível' },
          { label: 'Em evento', valor: stats.emEvento, cor: 'bg-yellow-50 text-yellow-700', filtro: 'Em Evento' },
          { label: 'Em locação', valor: stats.emLocacao, cor: 'bg-purple-50 text-purple-700', filtro: 'Em Locação' },
          { label: 'Sublocados', valor: stats.sublocados, cor: 'bg-teal-50 text-teal-700', filtro: 'Sublocado' },
          { label: 'Em manutenção', valor: stats.emManutencao, cor: 'bg-orange-50 text-orange-700', filtro: 'Manutenção' },
          { label: 'Com defeito', valor: stats.comDefeito, cor: stats.comDefeito > 0 ? 'bg-red-50 text-brand-red' : 'bg-green-50 text-green-700', filtro: 'Defeito' },
        ].map(s => (
          <button
            key={s.label}
            onClick={() => escolherStatus(s.filtro)}
            className={`card ${s.cor} border-0 text-left transition-all hover:shadow-md hover:-translate-y-0.5 ${statusFiltro === s.filtro && s.filtro !== 'Todos' ? 'ring-2 ring-brand-red ring-offset-1' : ''}`}
          >
            <p className="text-2xl font-bold">{s.valor}</p>
            <p className="text-xs font-medium">{s.label}</p>
          </button>
        ))}
      </div>

      <div className="space-y-3">
        <div className="flex gap-2">
          <input type="search" placeholder="Buscar por código, potência ou marca..." value={busca} onChange={e => setBusca(e.target.value)} className="input flex-1" />
          <button onClick={() => setVista(v => v === 'grid' ? 'lista' : 'grid')} className="btn-secondary px-3" title="Alternar vista">
            {vista === 'grid' ? (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>
            )}
          </button>
        </div>
        {grupo && (
          // Fundo tingido precisa da variante dark: (o projeto usa darkMode: 'class').
          <div className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm border border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
            <span className="flex-1 min-w-0">
              Recorte vindo do painel: <b>{grupo.label}</b>
            </span>
            <button
              onClick={() => setGrupo(null)}
              className="flex-shrink-0 font-semibold underline underline-offset-2 hover:no-underline"
            >
              Ver a frota toda
            </button>
          </div>
        )}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {STATUS_OPCOES.map(s => (
            <button key={s} onClick={() => escolherStatus(s)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-xl text-sm font-medium transition-colors ${statusFiltro === s ? 'bg-brand-red text-white' : 'bg-white border border-gray-200 text-gray-600 hover:border-brand-red hover:text-brand-red'}`}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {carregando ? (
        <div className="flex justify-center py-12"><div className="w-8 h-8 border-4 border-brand-red border-t-transparent rounded-full animate-spin" /></div>
      ) : filtrados.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <p className="text-4xl mb-3">⚡</p>
          <p>Nenhum gerador encontrado.</p>
        </div>
      ) : (
        <>
          <p className="text-sm text-gray-500">{filtrados.length} {filtrados.length === 1 ? 'gerador' : 'geradores'}</p>
          {vista === 'grid' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {filtrados.map(g => <GGCard key={g.id} gg={g} />)}
            </div>
          ) : (
            <div className="space-y-2">
              {filtrados.map(g => (
                <button key={g.id} onClick={() => navigate(`/geradores/${g.id}`)}
                  className="w-full text-left card hover:shadow-md transition-all flex items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-brand-black">{g.codigo}</p>
                      <span className={`badge ${statusGeradorCor(g.status)}`}>{statusGeradorLabel(g.status)}</span>
                    </div>
                    <p className="text-xs text-gray-500">{g.potencia} • {g.marca} {g.modelo}</p>
                    <p className="text-xs text-gray-400">{g.localizacao || 'Pátio SOS'}</p>
                  </div>
                  {g.horimetroAtual > 0 && <p className="text-sm text-gray-400 flex-shrink-0">{g.horimetroAtual?.toLocaleString('pt-BR')}h</p>}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {modalNovo && (
        <NovoGeradorModal
          geradores={geradores}
          onFechar={() => setModalNovo(false)}
          onSalvo={() => setModalNovo(false)}
        />
      )}
    </div>
  )
}
