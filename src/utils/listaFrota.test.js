import { describe, it, expect } from 'vitest'
import { resumoFrota, horimetroTexto } from './listaFrota'

describe('resumoFrota', () => {
  const frota = [
    { codigo: 'GG-001', status: 'disponivel' },
    { codigo: 'GG-002', status: 'disponivel' },
    { codigo: 'GG-003', status: 'em_evento' },
    { codigo: 'GG-004', status: 'locacao' },
    { codigo: 'GG-005', status: 'sublocado' },
    { codigo: 'GG-006', status: 'manutencao', temDefeito: true },
  ]

  it('conta cada situação da frota', () => {
    const r = resumoFrota(frota)
    expect(r.total).toBe(6)
    expect(r.disponiveis).toBe(2)
    expect(r.emEvento).toBe(1)
    expect(r.emLocacao).toBe(1)
    expect(r.sublocados).toBe(1)
    expect(r.emManutencao).toBe(1)
  })

  it('defeito é marcador próprio, não uma situação', () => {
    // O gerador com defeito tem um status (manutenção, disponível...) E o
    // marcador. Contar como situação faria a soma passar do total.
    const r = resumoFrota(frota)
    expect(r.comDefeito).toBe(1)
    expect(r.disponiveis + r.emEvento + r.emLocacao + r.sublocados + r.emManutencao).toBe(r.total)
  })

  it('aguenta lista vazia e registro capenga', () => {
    expect(resumoFrota()).toEqual({
      total: 0, disponiveis: 0, emEvento: 0, emLocacao: 0,
      sublocados: 0, emManutencao: 0, comDefeito: 0,
    })
    expect(resumoFrota([{}, null]).total).toBe(2)
  })
})

describe('horimetroTexto', () => {
  it('equipamento sem horímetro diz isso, não zero', () => {
    // Zero daria a entender que o gerador é novo ou nunca rodou, e algumas
    // máquinas simplesmente não têm o aparelho.
    expect(horimetroTexto({ semHorimetro: true, horimetroAtual: null })).toBe('sem horímetro')
    expect(horimetroTexto({ semHorimetro: true, horimetroAtual: 900 })).toBe('sem horímetro')
  })

  it('formata o número no padrão brasileiro', () => {
    expect(horimetroTexto({ horimetroAtual: 1671 })).toBe('1.671 h')
  })

  it('sem leitura, traço — nunca inventa 0 h', () => {
    expect(horimetroTexto({ horimetroAtual: null })).toBe('—')
    expect(horimetroTexto({ horimetroAtual: 0 })).toBe('—')
    expect(horimetroTexto({})).toBe('—')
    expect(horimetroTexto()).toBe('—')
  })
})
