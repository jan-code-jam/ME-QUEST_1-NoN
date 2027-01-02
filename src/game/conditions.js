import { coordTexto, getAdjacentCoordinates } from "../map/coordinates.js";

const STATE_FIELDS = new Set([
  "danoSufrido",
  "resistenciaMax",
  "minutosTotales",
  "minutosInicio",
  "col",
  "row",
]);

const normalizeItemName = (value) => String(value || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/[^a-z0-9]/g, "");

const OPERATORS = {
  igual: (left, right) => left === right,
  distinto: (left, right) => left !== right,
  mayor_que: (left, right) => left > right,
  mayor_o_igual: (left, right) => left >= right,
  menor_que: (left, right) => left < right,
  menor_o_igual: (left, right) => left <= right,
};

export function evaluateCondition(condition, { state, data, completedEncounters = new Set() }) {
  if (!condition || typeof condition !== "object") return false;

  switch (condition.tipo) {
    case "comparacion_estado": {
      if (!STATE_FIELDS.has(condition.campo)) return false;
      const left = state[condition.campo];
      const right = condition.valor_campo
        ? state[condition.valor_campo]
        : condition.valor;
      return OPERATORS[condition.operador]?.(left, right) ?? false;
    }

    case "inventario": {
      const minimum = condition.cantidad_minima ?? 1;
      const inBag = (state.mochila || []).some(
        (item) => item.id === condition.objeto_id && (item.cantidad ?? 1) >= minimum,
      );
      const itemName = data.itemsById?.get(condition.objeto_id)?.nombre;
      const expectedName = normalizeItemName(itemName);
      const equipped = Object.values(state.equipado || {}).some(
        (item) => item === condition.objeto_id || (expectedName && normalizeItemName(item) === expectedName),
      );
      if (condition.ubicacion === "equipado") return equipped;
      if (condition.ubicacion === "cualquiera") return inBag || equipped;
      return inBag;
    }

    case "grupo":
      if (!Array.isArray(condition.condiciones)) return false;
      if (condition.operador === "todas") {
        return condition.condiciones.every((child) => evaluateCondition(child, { state, data, completedEncounters }));
      }
      if (condition.operador === "alguna") {
        return condition.condiciones.some((child) => evaluateCondition(child, { state, data, completedEncounters }));
      }
      return false;

    case "combate_anterior": {
      const previous = state.ultimoCombate;
      if (!previous || previous.encuentro_id !== condition.encuentro_id) return false;
      const left = previous[condition.campo || "dano_recibido"];
      return OPERATORS[condition.operador || "igual"]?.(left, condition.valor ?? true) ?? false;
    }

    case "historial":
      return completedEncounters.has(condition.encuentro_id);

    case "tiempo": {
      const elapsed = state.minutosTotales - state.minutosInicio;
      return OPERATORS[condition.operador]?.(elapsed, condition.minutos) ?? false;
    }

    case "ubicacion": {
      if (condition.coord) {
        return coordTexto(state.col, state.row) === condition.coord;
      }
      const currentCoord = coordTexto(state.col, state.row);
      if (condition.tipo_terreno) {
        const location = data.mapByCoord?.get(currentCoord);
        if (location?.tipo === condition.tipo_terreno) return true;
      }
      if (condition.adyacente_tipo_terreno) {
        return getAdjacentCoordinates(currentCoord).some(
          (coordinate) => data.mapByCoord?.get(coordinate)?.tipo === condition.adyacente_tipo_terreno,
        );
      }
      return false;
    }

    case "por_defecto":
      return true;

    default:
      return false;
  }
}

export function findMatchingCondition(conditions, context) {
  if (!Array.isArray(conditions)) return null;
  const fallback = conditions.find((condition) => condition.tipo === "por_defecto");
  return conditions.find(
    (condition) => condition.tipo !== "por_defecto" && evaluateCondition(condition, context),
  ) || fallback || null;
}
