import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  caPurchaseGrantsEscuelaCompat,
  userBelongsToEscuelaSync,
  userHasEscuelaMembership,
} from './escuelaAccessRules.mjs';

const CA_ID = 'ca-product';
const OTHER_ID = 'other-product';
const CUTOFF = new Date('2026-12-19T03:00:00.000Z');
const BEFORE = new Date('2026-12-01T00:00:00.000Z');
const AFTER = new Date('2026-12-19T12:00:00.000Z');
const NOW = new Date('2026-12-19T18:00:00.000Z');

function caEntry(overrides = {}) {
  return {
    productoId: CA_ID,
    status: 'active',
    fechaCompra: BEFORE,
    expiresAt: null,
    ...overrides,
  };
}

describe('pertenencia a Escuela y compatibilidad histórica', () => {
  it('una compra nueva de Cuerpo Autónomo no abre la Escuela', () => {
    const user = { rol: 'User', cursosAdquiridos: [caEntry({ fechaCompra: AFTER })] };
    assert.equal(caPurchaseGrantsEscuelaCompat(user, CA_ID, NOW, CUTOFF), false);
    assert.equal(userBelongsToEscuelaSync(user, CA_ID, NOW), false);
  });

  it('una compra histórica vigente de Cuerpo Autónomo sí abre la Escuela', () => {
    const user = { rol: 'User', cursosAdquiridos: [caEntry()] };
    assert.equal(caPurchaseGrantsEscuelaCompat(user, CA_ID, NOW, CUTOFF), true);
    assert.equal(userBelongsToEscuelaSync(user, CA_ID, NOW), true);
  });

  it('si la compra histórica venció, se pierde Cuerpo Autónomo y el puente', () => {
    const user = {
      rol: 'User',
      cursosAdquiridos: [caEntry({ expiresAt: new Date('2026-12-15T00:00:00.000Z') })],
    };
    assert.equal(caPurchaseGrantsEscuelaCompat(user, CA_ID, NOW, CUTOFF), false);
  });

  it('una compra histórica sin fecha sigue abriendo la Escuela', () => {
    const user = { rol: 'User', cursosAdquiridos: [caEntry({ fechaCompra: null })] };
    assert.equal(caPurchaseGrantsEscuelaCompat(user, CA_ID, NOW, CUTOFF), true);
  });

  it('otra compra vieja no convierte una compra nueva de CA en acceso a Escuela', () => {
    const user = {
      rol: 'User',
      cursosAdquiridos: [
        { productoId: OTHER_ID, status: 'active', fechaCompra: BEFORE },
        caEntry({ fechaCompra: AFTER }),
      ],
    };
    assert.equal(caPurchaseGrantsEscuelaCompat(user, CA_ID, NOW, CUTOFF), false);
  });

  it('la membresía de Escuela es independiente de Cuerpo Autónomo', () => {
    const user = {
      rol: 'User',
      escuelasAdquiridas: [{ status: 'active', expiresAt: null }],
      cursosAdquiridos: [],
    };
    assert.equal(userHasEscuelaMembership(user, NOW), true);
    assert.equal(userBelongsToEscuelaSync(user, CA_ID, NOW), true);
  });

  it('sin compras no hay pertenencia', () => {
    const user = { rol: 'User', cursosAdquiridos: [], escuelasAdquiridas: [] };
    assert.equal(userBelongsToEscuelaSync(user, CA_ID, NOW), false);
  });

  it('un acceso con inicio futuro queda asignado pero todavía no vigente', () => {
    const user = {
      rol: 'User',
      escuelasAdquiridas: [{ status: 'active', startsAt: new Date('2027-01-05T03:00:00.000Z'), expiresAt: null }],
    };
    assert.equal(userHasEscuelaMembership(user, NOW), false);
    assert.equal(userBelongsToEscuelaSync(user, CA_ID, NOW), false);
  });

  it('la habilitación anticipada abre la plataforma sin adelantar el inicio de formación', () => {
    const user = {
      rol: 'User',
      escuelasAdquiridas: [{
        status: 'active',
        accessStartsAt: new Date('2026-12-19T03:00:00.000Z'),
        startsAt: new Date('2027-01-05T03:00:00.000Z'),
        expiresAt: new Date('2027-04-05T03:00:00.000Z'),
      }],
    };
    assert.equal(userHasEscuelaMembership(user, NOW), true);
    assert.equal(userBelongsToEscuelaSync(user, CA_ID, NOW), true);
  });
});
