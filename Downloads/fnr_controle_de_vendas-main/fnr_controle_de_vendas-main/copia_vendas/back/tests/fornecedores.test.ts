import request from 'supertest'
import jwt from 'jsonwebtoken'
import app from '../src/app'
import prisma from '../src/config/prisma'

describe('Testes da API de Fornecedores', () => {
  let token: string

  beforeAll(() => {
    token = jwt.sign(
      {
        sub: 'teste@fnr.com',
        id: 1,
      },
      process.env.JWT_SECRET || 'chave-secreta-de-teste',
      {
        expiresIn: '30m',
      }
    )
  })

 afterAll(async () => {
  await prisma.fornecedor.deleteMany({
    where: {
      cnpj: {
        in: [
          '12345678000199',
          '98765432000188',
          '11222333000144',
          '55666777000155',
          'ABC123XYZ',
        ],
      },
    },
  })

  await prisma.$disconnect()
})

    
  it('CT001 - deve cadastrar um fornecedor com dados válidos', async () => {
    const fornecedor = {
      cnpj: '12345678000199',
      razaoSocial: 'Fornecedor Teste Automatizado',
      responsavel: 'João da Silva',
      telefone: '81999999999',
      email: 'fornecedor.teste@fnr.com',
      endereco: 'Rua dos Testes, 100',
    }

    const response = await request(app)
      .post('/fornecedores')
      .set('Authorization', `Bearer ${token}`)
      .send(fornecedor)

    expect(response.status).toBe(201)
    expect(response.body).toMatchObject({
      cnpj: fornecedor.cnpj,
      razaoSocial: fornecedor.razaoSocial,
      responsavel: fornecedor.responsavel,
      telefone: fornecedor.telefone,
      email: fornecedor.email,
      endereco: fornecedor.endereco,
      ativo: true,
    })

    expect(response.body.id).toBeDefined()

    const fornecedorSalvo = await prisma.fornecedor.findUnique({
      where: {
        cnpj: fornecedor.cnpj,
      },
    })

    expect(fornecedorSalvo).not.toBeNull()
    expect(fornecedorSalvo?.razaoSocial).toBe(
      'Fornecedor Teste Automatizado'
    )
  })

  it('CT002 - deve rejeitar fornecedor com dados inválidos', async () => {
  const fornecedorInvalido = {
    cnpj: 'ABC123XYZ',
    razaoSocial: '123456789',
    responsavel: 'Teste Inválido',
    telefone: '81944444444',
    email: 'fornecedor.invalido@fnr.com',
    endereco: 'Rua do Erro, 600',
  }

  const response = await request(app)
    .post('/fornecedores')
    .set('Authorization', `Bearer ${token}`)
    .send(fornecedorInvalido)

  expect(response.status).toBe(400)

  const fornecedorSalvo = await prisma.fornecedor.findUnique({
    where: {
      cnpj: fornecedorInvalido.cnpj,
    },
  })

  expect(fornecedorSalvo).toBeNull()
})

  it('CT003 - deve listar os fornecedores ativos', async () => {
  const fornecedorCriado = await prisma.fornecedor.upsert({
    where: {
      cnpj: '98765432000188',
    },
    update: {
      ativo: true,
    },
    create: {
      cnpj: '98765432000188',
      razaoSocial: 'Fornecedor para Listagem',
      responsavel: 'Maria Souza',
      telefone: '81988888888',
      email: 'listagem.fornecedor@fnr.com',
      endereco: 'Rua da Listagem, 200',
      ativo: true,
    },
  })

  const response = await request(app)
    .get('/fornecedores')
    .set('Authorization', `Bearer ${token}`)

  expect(response.status).toBe(200)
  expect(Array.isArray(response.body)).toBe(true)

  const fornecedorEncontrado = response.body.find(
    (fornecedor: { id: number }) => fornecedor.id === fornecedorCriado.id
  )

  expect(fornecedorEncontrado).toBeDefined()
  expect(fornecedorEncontrado).toMatchObject({
    cnpj: '98765432000188',
    razaoSocial: 'Fornecedor para Listagem',
    ativo: true,
  })
})

it('CT004 - deve atualizar os dados de um fornecedor', async () => {
  const fornecedorCriado = await prisma.fornecedor.upsert({
    where: {
      cnpj: '11222333000144',
    },
    update: {
      razaoSocial: 'Fornecedor Antes da Atualização',
      responsavel: 'Carlos Lima',
      telefone: '81977777777',
      email: 'atualizacao.fornecedor@fnr.com',
      endereco: 'Rua Antiga, 300',
      ativo: true,
    },
    create: {
      cnpj: '11222333000144',
      razaoSocial: 'Fornecedor Antes da Atualização',
      responsavel: 'Carlos Lima',
      telefone: '81977777777',
      email: 'atualizacao.fornecedor@fnr.com',
      endereco: 'Rua Antiga, 300',
      ativo: true,
    },
  })

  const novosDados = {
    cnpj: '11222333000144',
    razaoSocial: 'Fornecedor Atualizado',
    responsavel: 'Carlos Lima Atualizado',
    telefone: '81966666666',
    email: 'fornecedor.atualizado@fnr.com',
    endereco: 'Rua Nova, 400',
    ativo: true,
  }

  const response = await request(app)
    .put(`/fornecedores/${fornecedorCriado.id}`)
    .set('Authorization', `Bearer ${token}`)
    .send(novosDados)

  expect(response.status).toBe(200)

  expect(response.body).toMatchObject({
    id: fornecedorCriado.id,
    cnpj: novosDados.cnpj,
    razaoSocial: novosDados.razaoSocial,
    responsavel: novosDados.responsavel,
    telefone: novosDados.telefone,
    email: novosDados.email,
    endereco: novosDados.endereco,
    ativo: true,
  })

  const fornecedorAtualizado = await prisma.fornecedor.findUnique({
    where: {
      id: fornecedorCriado.id,
    },
  })

  expect(fornecedorAtualizado).not.toBeNull()
  expect(fornecedorAtualizado?.razaoSocial).toBe(
    'Fornecedor Atualizado'
  )
  expect(fornecedorAtualizado?.telefone).toBe('81966666666')
  expect(fornecedorAtualizado?.email).toBe(
    'fornecedor.atualizado@fnr.com'
  )
})

it('CT005 - deve inativar um fornecedor', async () => {
  const fornecedorCriado = await prisma.fornecedor.upsert({
    where: {
      cnpj: '55666777000155',
    },
    update: {
      razaoSocial: 'Fornecedor para Inativação',
      responsavel: 'Ana Beatriz',
      telefone: '81955555555',
      email: 'inativacao.fornecedor@fnr.com',
      endereco: 'Rua da Inativação, 500',
      ativo: true,
    },
    create: {
      cnpj: '55666777000155',
      razaoSocial: 'Fornecedor para Inativação',
      responsavel: 'Ana Beatriz',
      telefone: '81955555555',
      email: 'inativacao.fornecedor@fnr.com',
      endereco: 'Rua da Inativação, 500',
      ativo: true,
    },
  })

  const response = await request(app)
    .patch(`/fornecedores/${fornecedorCriado.id}/inativar`)
    .set('Authorization', `Bearer ${token}`)

  expect(response.status).toBe(200)

  expect(response.body).toMatchObject({
    id: fornecedorCriado.id,
    cnpj: '55666777000155',
    ativo: false,
  })

  const fornecedorInativado = await prisma.fornecedor.findUnique({
    where: {
      id: fornecedorCriado.id,
    },
  })

  expect(fornecedorInativado).not.toBeNull()
  expect(fornecedorInativado?.ativo).toBe(false)
})

  it('CT006 - deve impedir o acesso aos fornecedores sem token JWT', async () => {
    const response = await request(app).get('/fornecedores')

    expect(response.status).toBe(401)
    expect(response.body).toEqual({
      detail: 'Token não fornecido',
    })
  })
})