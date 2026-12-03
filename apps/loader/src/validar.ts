// Regras de forma que o loader confere antes de mandar algo à API, iguais às de `@tone/contracts`
// (que o bundle não importa, para não levar o zod). Um campo fora delas derruba a requisição inteira.

/** Ids da tone (Recomendação, item do Pedido): `z.uuid()`. */
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `IdCliente`: o id da cliente logada na plataforma. */
export const CLIENTE = /^[A-Za-z0-9_:.-]{1,64}$/;
