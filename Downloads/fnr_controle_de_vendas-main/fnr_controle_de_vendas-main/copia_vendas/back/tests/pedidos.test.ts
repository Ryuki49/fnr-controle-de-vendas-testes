import request from 'supertest'
import jwt from 'jsonwebtoken'
import app from '../src/app'
import prisma from '../src/config/prisma'

describe('Testes da API de Pedidos', () => {
  let token: string

  beforeAll(() => {
    token = jwt.sign(
      {
        sub: 'teste.pedidos@fnr.com',
        id: 1,
      },
      process.env.JWT_SECRET || 'chave-secreta-de-teste',
      {
        expiresIn: '30m',
      }
    )
  })

  afterAll(async () => {
  await prisma.pedidoProduto.deleteMany({
    where: {
      pedido: {
        numeroPedido: {
          in: ['PED-TESTE-007', 'PED-DUPLICADO-008', 'PED-LISTAGEM-009', 'PED-ENTREGUE-010', 'PED-INATIVACAO-011'],
        },
      },
    },
  })

  await prisma.pedido.deleteMany({
    where: {
      numeroPedido: {
        in: ['PED-TESTE-007', 'PED-DUPLICADO-008', 'PED-LISTAGEM-009', 'PED-ENTREGUE-010', 'PED-INATIVACAO-011'],
      },
    },
  })

  await prisma.produto.deleteMany({
    where: {
      tipo: 'Produto Automatizado CT007',
    },
  })

  await prisma.$disconnect()
})

  it('CT007 - deve cadastrar um pedido com dados válidos', async () => {
    const produtoCriado = await prisma.produto.create({
      data: {
        tipo: 'Produto Automatizado CT007',
        quantidade: 10,
        valorUnit: 50,
        valorTotal: 500,
        unidadeMedida: 'UN',
        ativo: true,
      },
    })

    const pedidoValido = {
      numeroPedido: 'PED-TESTE-007',
      numeroOs: 'OS-TESTE-007',
      dtPedido: '2026-06-17',
      dtPrevistaEntrega: '2026-06-30',
      modalidadeFrete: 'CIF',
      transportadora: 'Transportadora Teste',
      ordemCompra: 'OC-007',
      modalidadeFaturamento: 'Integral',
      formaPagamento: 'PIX',
      condicaoPagamento: 'À vista',
      produtos: [
        {
          produtoId: produtoCriado.id,
          quantidade: 2,
          valorUnit: 50,
          valorTotal: 100,
          unidadeMedida: 'UN',
          descricao: 'Produto incluído no pedido automatizado',
        },
      ],
    }

    const response = await request(app)
      .post('/pedidos')
      .set('Authorization', `Bearer ${token}`)
      .send(pedidoValido)

    expect(response.status).toBe(201)

    expect(response.body).toMatchObject({
      numeroPedido: 'PED-TESTE-007',
      numeroOs: 'OS-TESTE-007',
      modalidadeFrete: 'CIF',
      formaPagamento: 'PIX',
      condicaoPagamento: 'À vista',
      entregue: false,
      ativo: true,
    })

    expect(response.body.id).toBeDefined()
    expect(Array.isArray(response.body.produtos)).toBe(true)
    expect(response.body.produtos).toHaveLength(1)

    expect(response.body.produtos[0]).toMatchObject({
      produtoId: produtoCriado.id,
      quantidade: 2,
      valorUnit: 50,
      valorTotal: 100,
      unidadeMedida: 'UN',
    })

    const pedidoSalvo = await prisma.pedido.findUnique({
      where: {
        numeroPedido: 'PED-TESTE-007',
      },
      include: {
        produtos: true,
      },
    })

    expect(pedidoSalvo).not.toBeNull()
    expect(pedidoSalvo?.entregue).toBe(false)
    expect(pedidoSalvo?.ativo).toBe(true)
    expect(pedidoSalvo?.produtos).toHaveLength(1)
    expect(pedidoSalvo?.produtos[0].valorTotal).toBe(100)
  })

  it('CT008 - deve rejeitar o cadastro de pedido com número duplicado', async () => {
  await prisma.pedido.upsert({
    where: {
      numeroPedido: 'PED-DUPLICADO-008',
    },
    update: {},
    create: {
      numeroPedido: 'PED-DUPLICADO-008',
      numeroOs: 'OS-DUPLICADA-008',
      dtPedido: new Date('2026-06-17'),
      entregue: false,
      ativo: true,
    },
  })

  const pedidoInvalido = {
    numeroPedido: 'PED-DUPLICADO-008',
    numeroOs: 'OS-NOVA-008',
    dtPedido: '2026-06-17',
    dtPrevistaEntrega: '2026-06-30',
    modalidadeFrete: 'CIF',
    formaPagamento: 'PIX',
    condicaoPagamento: 'À vista',
    produtos: [],
  }

  const response = await request(app)
    .post('/pedidos')
    .set('Authorization', `Bearer ${token}`)
    .send(pedidoInvalido)

  expect(response.status).toBe(409)

  expect(response.body).toEqual({
    detail: 'Já existe um pedido com esse número.',
  })

  const pedidosComMesmoNumero = await prisma.pedido.count({
    where: {
      numeroPedido: 'PED-DUPLICADO-008',
    },
  })

  expect(pedidosComMesmoNumero).toBe(1)
})

it('CT009 - deve listar os pedidos ativos', async () => {
  const pedidoCriado = await prisma.pedido.upsert({
    where: {
      numeroPedido: 'PED-LISTAGEM-009',
    },
    update: {
      ativo: true,
      entregue: false,
    },
    create: {
      numeroPedido: 'PED-LISTAGEM-009',
      numeroOs: 'OS-LISTAGEM-009',
      dtPedido: new Date('2026-06-17'),
      dtPrevistaEntrega: new Date('2026-06-30'),
      modalidadeFrete: 'CIF',
      formaPagamento: 'PIX',
      condicaoPagamento: 'À vista',
      entregue: false,
      ativo: true,
    },
  })

  const response = await request(app)
    .get('/pedidos')
    .set('Authorization', `Bearer ${token}`)

  expect(response.status).toBe(200)
  expect(Array.isArray(response.body)).toBe(true)

  const pedidoEncontrado = response.body.find(
    (pedido: { id: number }) => pedido.id === pedidoCriado.id
  )

  expect(pedidoEncontrado).toBeDefined()

  expect(pedidoEncontrado).toMatchObject({
    id: pedidoCriado.id,
    numeroPedido: 'PED-LISTAGEM-009',
    numeroOs: 'OS-LISTAGEM-009',
    modalidadeFrete: 'CIF',
    formaPagamento: 'PIX',
    condicaoPagamento: 'À vista',
    entregue: false,
    ativo: true,
  })
})

it('CT010 - deve marcar um pedido como entregue', async () => {
  const pedidoCriado = await prisma.pedido.upsert({
    where: {
      numeroPedido: 'PED-ENTREGUE-010',
    },
    update: {
      entregue: false,
      dtEntrega: null,
      ativo: true,
    },
    create: {
      numeroPedido: 'PED-ENTREGUE-010',
      numeroOs: 'OS-ENTREGUE-010',
      dtPedido: new Date('2026-06-17'),
      dtPrevistaEntrega: new Date('2026-06-30'),
      modalidadeFrete: 'FOB',
      formaPagamento: 'Boleto',
      condicaoPagamento: '30 dias',
      entregue: false,
      ativo: true,
    },
  })

  const response = await request(app)
    .post(`/pedidos/${pedidoCriado.id}/entregue`)
    .set('Authorization', `Bearer ${token}`)

  expect(response.status).toBe(200)
  expect(response.body).toEqual({
    ok: true,
  })

  const pedidoAtualizado = await prisma.pedido.findUnique({
    where: {
      id: pedidoCriado.id,
    },
  })

  expect(pedidoAtualizado).not.toBeNull()
  expect(pedidoAtualizado?.entregue).toBe(true)
  expect(pedidoAtualizado?.dtEntrega).not.toBeNull()
})

it('CT011 - deve inativar e reativar um pedido', async () => {
  const pedidoCriado = await prisma.pedido.upsert({
    where: {
      numeroPedido: 'PED-INATIVACAO-011',
    },
    update: {
      ativo: true,
      entregue: false,
    },
    create: {
      numeroPedido: 'PED-INATIVACAO-011',
      numeroOs: 'OS-INATIVACAO-011',
      dtPedido: new Date('2026-06-17'),
      dtPrevistaEntrega: new Date('2026-06-30'),
      modalidadeFrete: 'CIF',
      formaPagamento: 'PIX',
      condicaoPagamento: 'À vista',
      entregue: false,
      ativo: true,
    },
  })

  const respostaInativacao = await request(app)
    .patch(`/pedidos/${pedidoCriado.id}/inativar`)
    .set('Authorization', `Bearer ${token}`)

  expect(respostaInativacao.status).toBe(200)
  expect(respostaInativacao.body).toMatchObject({
    id: pedidoCriado.id,
    numeroPedido: 'PED-INATIVACAO-011',
    ativo: false,
  })

  const pedidoInativado = await prisma.pedido.findUnique({
    where: {
      id: pedidoCriado.id,
    },
  })

  expect(pedidoInativado).not.toBeNull()
  expect(pedidoInativado?.ativo).toBe(false)

  const listaAtivos = await request(app)
    .get('/pedidos')
    .set('Authorization', `Bearer ${token}`)

  expect(listaAtivos.status).toBe(200)

  const apareceNosAtivos = listaAtivos.body.some(
    (pedido: { id: number }) => pedido.id === pedidoCriado.id
  )

  expect(apareceNosAtivos).toBe(false)

  const listaInativos = await request(app)
    .get('/pedidos?inativo=true')
    .set('Authorization', `Bearer ${token}`)

  expect(listaInativos.status).toBe(200)

  const apareceNosInativos = listaInativos.body.some(
    (pedido: { id: number }) => pedido.id === pedidoCriado.id
  )

  expect(apareceNosInativos).toBe(true)

  const respostaReativacao = await request(app)
    .patch(`/pedidos/${pedidoCriado.id}/reativar`)
    .set('Authorization', `Bearer ${token}`)

  expect(respostaReativacao.status).toBe(200)
  expect(respostaReativacao.body).toMatchObject({
    id: pedidoCriado.id,
    ativo: true,
  })

  const pedidoReativado = await prisma.pedido.findUnique({
    where: {
      id: pedidoCriado.id,
    },
  })

  expect(pedidoReativado).not.toBeNull()
  expect(pedidoReativado?.ativo).toBe(true)
})

  it('CT012 - deve impedir o acesso aos pedidos sem token JWT', async () => {
    const response = await request(app).get('/pedidos')

    expect(response.status).toBe(401)
    expect(response.body).toEqual({
      detail: 'Token não fornecido',
    })
  })
})