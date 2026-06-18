import request from 'supertest'
import app from '../src/app'

describe('API FNR Controle de Vendas', () => {
  it('deve responder na rota principal', async () => {
    const response = await request(app).get('/')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      message: 'Bem-vindo à API de Controle de Vendas (Node.js)',
    })
  })
})