const STATE_FIELDS = new Set([
  "danoSufrido",
  "resistenciaMax",
  "minutosTotales",
  "minutosInicio",
  "col",
  "row",
  "danoRecibidoEnCombate",
]);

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
      return (state.mochila || []).some(
        (item) => item.id === condition.objeto_id && (item.cantidad ?? 1) >= minimum,
      );
    }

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
        const { coordTexto } = data.coordinateHelpers || {};
        return typeof coordTexto === "function"
          ? coordTexto(state.col, state.row) === condition.coord
          : false;
      }
      if (condition.tipo_terreno) {
        const { coordTexto } = data.coordinateHelpers || {};
        if (typeof coordTexto !== "function") return false;
        const location = data.mapByCoord?.get(coordTexto(state.col, state.row));
        return location?.tipo === condition.tipo_terreno;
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
