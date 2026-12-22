const es = {
  nav: {
    home: 'Inicio',
    dashboard: 'Panel de control',
    apiDocs: 'Documentación API',
    toggleMenu: 'Alternar menú',
    toggleAlerts: 'Alternar alertas de precios',
    appName: 'Stellar Oracle',
  },
  footer: {
    text: 'Stellar Unified Price Oracle · Portal de desarrolladores y panel de análisis',
    securityLink: 'Seguridad',
    version: 'v{{version}} ({{sha}})',
  },

  dashboard: {
    title: 'Panel de Oracle de Precios',
    subtitle: 'Agregado de Chainlink, Redstone, Band y Reflector',
    search: {
      placeholder: 'Buscar par de activos...',
      ariaLabel: 'Buscar par de activos',
    },
    filter: {
      toggle: 'Filtrar',
      ariaLabel: 'Alternar panel de filtros',
    },
    select: {
      button: 'Seleccionar',
      buttonWithCount: 'Seleccionar ({{count}})',
      buttonShort: 'Sel',
      ariaLabel: 'Alternar modo de selección',
    },
    viewToggle: {
      ariaLabel: 'Alternar vista',
      card: 'Vista de tarjetas',
      table: 'Vista de tabla',
    },
    alerts: {
      ariaLabel: 'Configurar canales de notificación',
      title: 'Alertas',
    },
    selection: {
      count: '{{count}} seleccionados',
      selectAll: 'Seleccionar todo',
      deselectAll: 'Deseleccionar todo',
      exportCsv: 'Exportar CSV',
    },
    emptyState: {
      noFeeds: 'No hay feeds de precios disponibles',
      noFeedsDetail: 'Conecte a la API del agregador para ver datos de precios.',
      noResults: 'Sin resultados',
      noResultsSearch: 'Sin resultados para "{{search}}"',
      noResultsFilterHint: 'Intente ajustar sus filtros.',
      noResultsSearchHint: 'Intente un término de búsqueda diferente.',
    },
    loadingAriaLabel: 'Cargando tarjetas de precios',
    feedsAriaLabel: 'Feeds de precios',
    // ── Touch gestures / Pull-to-refresh (#293) ─────────────────────────
    pullToRefresh: {
      pull: 'Desliza hacia abajo para actualizar',
      release: 'Suelta para actualizar',
      refreshing: 'Actualizando…',
    },
  },

  filter: {
    title: 'Filtros y Ordenar',
    clearAll: 'Limpiar todo ({{count}})',
    sources: 'Fuentes Oracle',
    lastUpdated: 'Última actualización',
    confidence: 'Confianza: {{min}}%–{{max}}%',
    confidenceMin: 'Mín',
    confidenceMax: 'Máx',
    priceRange: 'Rango de precios',
    priceMin: 'Mín',
    priceMax: 'Máx',
    sortBy: 'Ordenar por',
    sortDefault: 'Por defecto',
    sortDirection: {
      ascending: 'Ascendente',
      descending: 'Descendente',
      ariaLabel: 'Dirección de ordenación: {{direction}}',
    },
    updatedWithin: {
      all: 'Cualquier momento',
      '1h': '1 h',
      '6h': '6 h',
      '24h': '24 h',
      '7d': '7 d',
    },
    sort: {
      pair: 'Par (A–Z)',
      priceHigh: 'Precio (Mayor → Menor)',
      priceLow: 'Precio (Menor → Mayor)',
      confidence: 'Confianza',
      recent: 'Última actualización',
    },
    ariaLabels: {
      minConfidence: 'Confianza mínima',
      maxConfidence: 'Confianza máxima',
      sortBy: 'Ordenar por',
      minPrice: 'Precio mínimo',
      maxPrice: 'Precio máximo',
    },
  },

  priceCard: {
    updated: 'Actualizado {{time}}',
    confidence: '{{value}}% confianza',
    alertSet: 'Alerta activa',
    setAlert: 'Crear alerta',
    ariaLabel: 'Ver detalles de {{pair}}',
    alertAriaLabel: 'Crear alerta para {{pair}}',
    confidenceTooltip:
      'La confianza refleja cuán consistente es el precio entre las fuentes oracle. 100% significa que todas las fuentes coinciden exactamente.',
  },

  metricHelp: {
    docsTitle: 'Cómo entender las métricas de precios',
    helpFor: 'Ayuda: {{topic}}',
    readDocs: 'Leer la guía de métricas',
    topics: {
      confidence: {
        title: 'Confianza',
        description:
          'Puntuación de 0 a 1 que indica cuánto coinciden las fuentes oracle disponibles. 0,95 equivale a un 95% de confianza; no es la probabilidad de que el precio sea correcto.',
      },
      divergence: {
        title: 'Divergencia',
        description:
          'Diferencia porcentual entre el agregado fuera de la cadena y el último valor del oráculo en cadena. Una diferencia mayor puede indicar retrasos o desacuerdo entre fuentes.',
      },
      staleness: {
        title: 'Actualidad de los datos',
        description:
          'Tiempo transcurrido desde que se informó este precio. Los datos antiguos pueden no reflejar el mercado actual; el umbral de actualidad configurado indica cuándo se consideran obsoletos.',
      },
      weights: {
        title: 'Pesos de agregación',
        description:
          'Proporción que aporta cada fuente activa al precio ponderado. Los pesos activos suman el 100%; las fuentes excluidas no aportan nada.',
      },
    },
  },

  table: {
    ariaLabel: 'Tabla de feeds de precios',
    columns: {
      pair: 'Par',
      price: 'Precio',
      confidence: 'Confianza',
      sources: 'Fuentes',
      updated: 'Actualizado',
      alert: 'Alerta',
      select: 'Seleccionar',
    },
    row: {
      liveAriaLabel: 'Datos en vivo',
      alertAriaLabel: 'Alerta activa',
      rowAriaLabel: 'Ver detalles de {{pair}}',
      alertSet: 'Alerta activa',
      setAlert: 'Crear alerta',
      alertButtonAriaLabel: 'Crear alerta para {{pair}}',
    },
  },

  alertModal: {
    titleNew: 'Nueva Alerta de Precio',
    titleEdit: 'Editar Alerta',
    ariaLabelNew: 'Crear alerta de precio',
    ariaLabelEdit: 'Editar alerta de precio',
    close: 'Cerrar modal',
    firedOnceNotice: 'Esta alerta se activó el {{time}} ({{count}} en total). Vuelve a habilitarla para reutilizarla.',
    fireCount: 'Activada {{count}} vez(es)',
    fields: {
      assetPair: 'Par de activos',
      assetPairPlaceholder: 'ej. BTC/USD',
      upperThreshold: 'Umbral superior',
      upperPlaceholder: 'Precio máximo',
      lowerThreshold: 'Umbral inferior',
      lowerPlaceholder: 'Precio mínimo',
      triggerOnce: 'Activar una vez',
      triggerOnceDescription: 'La alerta se desactiva tras ser activada',
      alertMode: 'Modo de alerta',
      alertModeAbsolute: 'Precio absoluto',
      alertModePercentage: '% Movimiento de precio',
      percentageThreshold: 'Umbral de cambio',
      percentageWindow: 'Ventana de tiempo',
      percentageDirection: 'Dirección',
      percentageRelativeTo: 'Relativo a',
      window5min: '5 minutos',
      window15min: '15 minutos',
      window1hr: '1 hora',
      window24hr: '24 horas',
      directionUp: '↑ Subida',
      directionDown: '↓ Bajada',
      directionEither: '↕ Cualquiera',
      relativeToOpen: 'Apertura del período',
      relativeToPreviousClose: 'Cierre anterior',
      relativeToMovingAverage: 'Media móvil',
      alertType: 'Tipo de alerta',
      alertTypeOneTime: 'Una vez',
      alertTypePersistent: 'Persistente',
      alertTypeOneTimeDesc: 'Se activa una vez y se desactiva. Vuélvela a habilitar para reutilizarla.',
      alertTypePersistentDesc: 'Se activa cada vez que se cumple la condición. Registra el contador.',
      cooldown: 'Espera entre alertas',
      cooldownOff: 'Desactivada (activar de inmediato)',
      cooldown1min: '1 minuto',
      cooldown5min: '5 minutos',
      cooldown15min: '15 minutos',
      cooldown1hr: '1 hora',
      cooldownDesc:
        'Tiempo mínimo entre reactivaciones, para evitar spam de notificaciones cuando el precio oscila alrededor del umbral.',
    },
    actions: {
      delete: 'Eliminar alerta',
      cancel: 'Cancelar',
      save: 'Guardar cambios',
      create: 'Crear alerta',
      reEnable: 'Rehabilitar alerta',
    },
    validation: {
      assetPairRequired: 'El par de activos es obligatorio',
      atLeastOneThreshold: 'Se requiere al menos un umbral',
      mustBePositive: 'Debe ser un número positivo',
      upperGreaterThanLower: 'Debe ser mayor que el umbral inferior',
      lowerLessThanUpper: 'Debe ser menor que el umbral superior',
      invalidDate: 'Introduce una fecha válida',
    },
    conditions: {
      title: 'Condiciones adicionales',
      description: 'Añade condiciones extra al campo anterior, combinadas con AND/OR.',
      add: '+ Añadir condición',
      logicLabel: 'Combinar condiciones con',
      and: 'Y',
      or: 'O',
      operatorLabel: 'Operador de la condición {{index}}',
      valueLabel: 'Valor de la condición {{index}}',
      windowLabel: 'Ventana de tiempo de la condición {{index}}',
      remove: 'Eliminar condición {{index}}',
      priceUnit: 'USD',
      operator_gt: '>',
      operator_gte: '≥',
      operator_lt: '<',
      operator_lte: '≤',
      operator_eq: '=',
    },
    escalation: {
      enable: 'Activar política de escalado',
      description: 'Notifica a canales adicionales con retrasos crecientes mientras la alerta siga activa.',
      addStep: '+ Añadir paso',
      channelLabel: 'Canal del paso {{step}}',
      delayLabel: 'Retraso en minutos del paso {{step}}',
      removeStep: 'Eliminar paso {{step}}',
      minutesSuffix: 'min',
      channel_inApp: 'En la app',
      channel_email: 'Correo',
      channel_webPush: 'Push web',
      channel_webhook: 'Webhook',
      channel_telegram: 'Telegram',
      channel_discord: 'Discord',
      error_invalidDelay: 'Paso {{step}}: el retraso debe ser un número de minutos no negativo',
      error_outOfOrder: 'Paso {{step}}: el retraso no puede ser anterior al del paso previo',
    },
    // ── Price-level retest detection (#491) ──────────────────────────────
    retest: {
      title: 'Notificar en retest',
      description: 'También se dispara si el precio vuelve a entrar en este nivel superado después de salir de él.',
    },
    lifecycle: {
      title: 'Ciclo de vida de la regla',
      expiryLabel: 'Fecha de vencimiento (opcional)',
      reviewLabel: 'Recordatorio de revisión (opcional)',
      description:
        'El vencimiento desactiva la regla al final de esa fecha local. La revisión solo es un recordatorio.',
    },
    // ── Alert simulation (#490) ──────────────────────────────────────────
    simulate: {
      title: 'Probar alerta',
      run: 'Ejecutar simulación',
      description:
        'Reproduce una serie de precios sintética con la misma lógica de evaluación que en vivo, marcando exactamente dónde se dispararía esta alerta.',
      idle: 'Ejecuta una simulación para ver cómo se comporta esta alerta sin tocar tu configuración en vivo.',
    },
    // ── Per-alert channel routing (#492) ──────────────────────────────────
    channels: {
      title: 'Notificar mediante',
      description:
        'Elige dónde se entrega esta alerta. Déjalo vacío para usar los canales configurados en tus ajustes de notificación.',
      useGlobal: 'Usar valores globales por defecto',
      noneConfigured: 'No hay canales configurados: configura los canales en Ajustes de notificación primero.',
      readiness: {
        title: 'Disponibilidad de canales',
        remoteNote:
          'Solo se comprueba la configuración local y el permiso del navegador; no se verifica la entrega remota.',
        blocked: 'Resuelve los problemas de disponibilidad antes de guardar.',
        ready: 'Disponible localmente',
        disabled: 'El canal está desactivado en los ajustes de notificación',
        missingConfiguration: 'Falta la configuración necesaria del canal',
        missingSecret: 'Falta el secreto de sesión; vuelve a introducirlo en los ajustes de notificación',
        permissionRequired: 'No se ha concedido el permiso de notificaciones del navegador',
        permissionDenied: 'Se denegaron las notificaciones; cambia el permiso en los ajustes del navegador',
        unsupported: 'Las notificaciones del navegador no están disponibles en este entorno',
      },
    },
    presets: {
      title: 'Empezar desde una plantilla',
      myPresets: 'Mis plantillas',
      deleteCustom: 'Eliminar plantilla {{name}}',
      nameLabel: 'Nombre de la plantilla',
      descriptionLabel: 'Descripción (opcional)',
      save: 'Guardar plantilla',
      saveCurrentAsPreset: '+ Guardar configuración actual como plantilla',
    },
  },

  alertPanel: {
    title: 'Alertas de Precio',
    newBadge: '{{count}} Nueva',
    empty: 'No hay alertas configuradas',
    close: 'Cerrar panel de alertas',
    delivery: {
      title: 'Intentos de entrega',
      empty: 'No hay intentos registrados en esta sesión; el historial anterior no está disponible.',
      status_queued: 'Reintentando',
      status_delivered: 'Aceptado',
      status_failed: 'Fallido',
      attemptCount: '{{count}} intentos',
      attemptDelivered: 'Intento {{attempt}} aceptado',
      attemptFailed: 'Intento {{attempt}} fallido: {{error}}',
      unknownError: 'Error desconocido',
    },
    lifecycle: {
      title: 'Programación de la regla',
      expired: 'Vencida',
      expiresOn: 'Vence {{date}}',
      reviewDue: 'Revisión pendiente',
      reviewOn: 'Revisar {{date}}',
    },
    sections: {
      triggered: 'Activadas',
      active: 'Alertas activas',
      inactive: 'Inactivas',
      snoozed: 'Silenciadas',
      firedOnce: 'Disparadas (Una vez)',
    },
    triggered: {
      justNow: 'Ahora mismo',
      priceCrossed: 'El precio cruzó',
      markRead: 'Marcar leída',
      delete: 'Eliminar',
    },
    active: {
      pause: 'Pausar alerta',
      delete: 'Eliminar alerta',
    },
    inactive: {
      resume: 'Reanudar alerta',
      delete: 'Eliminar alerta',
    },
    snooze: {
      button: 'Silenciar',
      unsnooze: 'Quitar silencio',
      '15min': '15 minutos',
      '1hr': '1 hora',
      '4hr': '4 horas',
      '24hr': '24 horas',
      tomorrow: 'Hasta mañana (8 AM)',
      expiresInMins: 'Silenciada {{mins}}m',
      expiresInHrs: 'Silenciada {{hrs}}h',
    },
    badge: {
      oneTime: 'Una vez',
      persistent: 'Persistente',
      snoozed: 'Silenciada',
      fired: 'Disparada',
    },
    // Alert health checks (#493)
    health: {
      badge: 'Puede que nunca se dispare',
      review: 'Revisar',
      dismiss: 'Descartar',
      title: 'Comprobación de salud',
      reasonNeverSatisfiable: 'Este umbral nunca se ha alcanzado en el historial observado.',
      reasonInsufficientHistory: 'Todavía no hay suficiente historial de precios para juzgar esta condición.',
      suggestion: 'Los datos observados sugieren {{value}} en su lugar.',
    },
    fired: {
      at: 'Disparada el {{time}}',
      reEnable: 'Rehabilitar alerta',
    },
    conditions: {
      between: 'Entre ${{lower}} y ${{upper}}',
      above: '↑ Por encima de ${{upper}}',
      below: '↓ Por debajo de ${{lower}}',
      none: 'Sin umbral',
      percentage: '{{direction}} {{pct}}% en {{window}}',
      dir_up: '↑ Subida',
      dir_down: '↓ Bajada',
      dir_either: '↕ Cualquiera',
    },
    tabs: {
      alerts: 'Alertas',
      history: 'Historial',
      archived: 'Archivadas',
    },
    bulk: {
      selectRules: 'Seleccionar reglas ({{count}} seleccionadas)',
      selectAll: 'Seleccionar todas',
      clearSelection: 'Borrar selección',
      pause: 'Pausar seleccionadas',
      archive: 'Archivar seleccionadas',
      editDates: 'Editar fechas en bloque',
      applyExpiry: 'Cambiar fecha de vencimiento',
      applyReview: 'Cambiar recordatorio de revisión',
      expiryHelp: 'Elige una fecha o déjala vacía para borrar el vencimiento. Usa el final del día local.',
      reviewHelp: 'Elige una fecha o déjala vacía para borrar el recordatorio.',
      saveDates: 'Aplicar cambios de fecha',
      cancel: 'Cancelar',
      restore: 'Restaurar regla',
      archivedEmpty: 'No hay reglas archivadas',
    },
    history: {
      empty: 'Aún no se ha disparado ninguna alerta',
      searchPlaceholder: 'Buscar por par de activos…',
      noResults: 'Ningún registro coincide con tu búsqueda',
      clear: 'Borrar historial',
      clearConfirm: '¿Borrar todo el historial de alertas? Esta acción no se puede deshacer.',
      exportCsv: 'Exportar CSV',
      exportJson: 'Exportar JSON',
      sourceNote:
        'Se almacena solo en este navegador; se conservan como máximo los 500 registros más recientes. La exportación incluye los resultados de búsqueda actuales. Las horas están en UTC. No es un registro de auditoría verificado por el servidor.',
      storageUnavailable:
        'El almacenamiento del navegador no está disponible. Solo se pueden mostrar registros de esta sesión y quizá no se conserven.',
      storageError:
        'No se pudo leer el historial guardado; que esté vacío no confirma que no se hayan activado alertas.',
      retentionLimit: 'Se alcanzó el límite de 500 registros; es posible que se hayan descartado eventos anteriores.',
      exporting: 'Preparando la exportación del historial de alertas…',
      exportComplete: 'La exportación del historial de alertas está lista.',
      exportFailed: 'No se pudo exportar el historial de alertas. Inténtalo de nuevo.',
      count_one: '{{count}} alerta disparada',
      count_other: '{{count}} alertas disparadas',
      priceAt: 'Precio: ${{price}}',
    },
    escalation: {
      label: 'Escalado:',
      progress: '{{fired}} de {{total}} pasos disparados',
      historyBadge: 'Escalado · {{channel}}',
    },
    // ── Price-level retest detection (#491) ───────────────────────────────
    retest: {
      inBreach: 'En el nivel',
      exited: 'Fuera del nivel',
      idle: 'Monitorizando',
      historyBadge: 'Retest',
    },
  },

  alertPresets: {
    whaleMove: {
      name: 'Movimiento de ballena',
      description: 'Una gran oscilación de precio en cualquier dirección en poco tiempo.',
      useCase: 'Detecta movimientos repentinos de un gran tenedor antes de que reaccione el mercado.',
    },
    breakout: {
      name: 'Ruptura',
      description:
        'Impulso confirmado en dos ventanas: un fuerte movimiento de 1 hora que aún acelera en los últimos 15 minutos.',
      useCase: 'Detecta un movimiento que es más que ruido: la tendencia está confirmada, no solo empezando.',
    },
    pegBreak: {
      name: 'Ruptura de paridad de stablecoin',
      description: 'El precio se desvía más de un 1% de su paridad de $1.00 en cualquier dirección.',
      useCase: 'Recibe una alerta temprana si una stablecoin que usas está perdiendo su paridad.',
    },
  },

  connection: {
    live: 'En vivo',
    connecting: 'Conectando',
    reconnecting: 'Reconectando',
    offline: 'Sin conexión',
    rateLimited: 'Límite de tasa',
    rateLimitedWithTimer: 'Límite de tasa ({{seconds}}s)',
    ariaLabel: 'WebSocket {{status}}',
    rateLimitedAriaLabel: 'API con límite de tasa',
    tooltips: {
      connected: 'WebSocket conectado. Las actualizaciones de precios se transmiten en tiempo real.',
      connecting: 'Estableciendo conexión WebSocket con el servidor de feeds de precios.',
      reconnecting: 'Se perdió la conexión WebSocket. Intentando reconectar automáticamente.',
      disconnected: 'WebSocket sin conexión. Los precios se actualizan sólo mediante sondeo REST.',
      rateLimited:
        'La API está temporalmente limitada. Las solicitudes se reanudarán después del período de reintento.',
    },
  },

  error: {
    title: 'Algo salió mal',
    defaultMessage: 'Ocurrió un error inesperado.',
    reload: 'Recargar página',
  },

  network: {
    offline: 'Sin conexión a internet',
    offlineDetail: 'Los datos pueden estar desactualizados hasta que se reconecte',
  },

  pwa: {
    installTitle: 'Instalar Stellar Oracle',
    installDetail: 'Ten los precios de los oráculos a un toque, con la aplicación disponible sin conexión.',
    installAction: 'Instalar',
    installing: 'Abriendo…',
    installDismiss: 'Ahora no',
    installError: 'No se pudo abrir la instalación. Puedes instalar la aplicación desde el menú del navegador.',
    updateTitle: 'Actualización disponible',
    updateVersion: 'Versión {{version}}',
    updateNotes: 'Incluye las últimas mejoras y correcciones.',
    updateAction: 'Recargar',
    updating: 'Aplicando…',
    updateDismiss: 'Más tarde',
    offlineReady: 'La aplicación está disponible sin conexión. Los precios en directo requieren conexión.',
    errorTitle: 'La actualización o el modo sin conexión no están disponibles',
    errorDetail: 'La aplicación actual sigue disponible en línea; no se aplicó el cambio solicitado.',
    dismissError: 'Cerrar',
  },

  notFound: {
    heading: '404',
    message: 'Página no encontrada',
    backToDashboard: 'Volver al panel',
  },

  priceDetail: {
    back: 'Volver',
    backAriaLabel: 'Volver al panel de control',
    sections: {
      currentPrice: 'Precio actual',
      oracleSources: 'Fuentes Oracle',
      priceHistory: 'Historial de precios (paginado)',
      importData: 'Importar datos de precios',
    },
    live: 'EN VIVO',
    confidence: '{{value}}% confianza',
    updated: 'Actualizado {{time}}',
    historyError: 'Error al cargar el historial de precios: {{message}}',
    historyStorageWarning:
      'El almacenamiento del navegador está casi lleno. El navegador podría eliminar el historial de precios guardado localmente; los precios en vivo no se ven afectados.',
    emptyState: {
      title: 'No hay datos de precio disponibles',
      detail: 'No hay datos de precio disponibles para este par.',
    },
    tabs: {
      overview: 'Resumen',
      proof: 'Prueba',
    },
    proof: {
      loadingLabel: 'Cargando prueba en cadena',
      historicalSelectorLabel: 'Verificar registro',
      latestOption: 'Más reciente',
      unsupported: {
        title: 'Prueba en cadena no disponible',
        detail:
          'Este par de activos aún no tiene una representación canónica en cadena de Stellar, por lo que no hay ningún registro de oráculo Soroban que verificar. Consulta la hoja de ruta del oráculo en cadena para saber qué se necesita para llevar un feed a la cadena.',
      },
      error: 'Error al cargar la prueba en cadena: {{message}}',
      retry: 'Reintentar',
      aggregateSection: 'Compromiso agregado',
      aggregateSignature: 'Firma agregada',
      contractId: 'Contrato',
      transaction: 'Transacción',
      ledger: 'Ledger #{{sequence}}',
      viewOnExplorer: 'Ver en el explorador',
      contributionsSection: 'Contribuciones de fuentes',
      contributionsCount: '{{count}} fuentes contribuyeron a este registro',
      copy: 'Copiar',
      copyProofPayload: 'Copiar carga útil de la prueba',
      copied: 'Copiado al portapapeles',
      copyFailed: 'Error al copiar al portapapeles',
    },
  },

  csv: {
    imported: 'Datos CSV importados — se muestran como superposición en el gráfico',
    clear: 'Limpiar',
    dropOrBrowse: 'Suelta un archivo CSV o',
    browse: 'examina',
    hint: 'Columnas: timestamp, price — máx 5 MB',
    uploadAriaLabel: 'Subir archivo CSV para importar datos de precios',
    errors: {
      tooLarge: 'El archivo supera el límite de 5 MB',
      invalidType: 'Solo se admiten archivos CSV',
      empty: 'El archivo está vacío',
      noValidRows: 'No se encontraron filas válidas. Columnas esperadas: timestamp, price',
    },
  },

  export: {
    button: 'Exportar',
    ariaLabel: 'Exportar datos',
    exportAs: 'Exportar como {{format}}',
    langSelector: 'Lenguaje del fragmento de código',
    columns: {
      button: 'Columnas',
      title: 'Seleccionar columnas de exportación',
      preset: {
        minimal: 'Mínimo',
        standard: 'Estándar',
        full: 'Completo',
      },
      search: 'Filtrar columnas…',
      available: 'Disponibles',
      noMatches: 'No hay columnas que coincidan',
      selectedOrder: 'Seleccionadas (arrastra para reordenar)',
      preview: 'Vista previa',
    },
  },

  settings: {
    title: 'Configuración',
    close: 'Cerrar configuración',
    sections: {
      data: 'Datos',
      accessibility: 'Accesibilidad',
      privacy: 'Privacidad',
      language: 'Idioma',
    },
    fields: {
      refreshInterval: 'Intervalo de actualización',
      chartTimeRange: 'Rango de tiempo del gráfico',
      chartHistoryPageSize: 'Puntos del historial por página',
      staleThreshold: 'Umbral de activo desactualizado',
    },
    accessibility: {
      reducedMotion: 'Movimiento reducido',
      reducedMotionDesc: 'Desactiva animaciones y transiciones para usuarios sensibles al movimiento',
      highContrast: 'Alto contraste',
      highContrastDesc: 'Aumenta las relaciones de contraste de color para usuarios con baja visión',
      largeText: 'Texto grande',
      largeTextDesc: 'Aumenta el tamaño de fuente base en todo el panel',
    },
    privacy: {
      enableAnalytics: 'Habilitar análisis',
      enableAnalyticsDesc: 'Permitir análisis centrados en privacidad para el uso de funciones (se puede cancelar).',
    },
    language: {
      label: 'Idioma de la interfaz',
      rtlOverride: 'Forzar diseño RTL',
      rtlOverrideDesc: 'Anular dirección a RTL para pruebas sin cambiar de idioma',
    },
    actions: {
      undo: 'Deshacer',
      undoShortcut: 'Ctrl+Z',
      undoAriaLabel: 'Deshacer último cambio',
      redo: 'Rehacer',
      redoShortcut: 'Ctrl+Shift+Z',
      redoAriaLabel: 'Rehacer último cambio deshecho',
      clear: 'Limpiar',
      clearAriaLabel: 'Limpiar historial de deshacer',
    },
  },

  apiDocs: {
    title: 'Documentación de la API',
    subtitle: 'Endpoints REST y WebSocket expuestos por el Agregador Oracle Unificado de Precios de Stellar.',
    openSpec: 'Abrir especificación OpenAPI',
    baseUrl: 'URL base:',
    ws: 'WS:',
    cacheStatus: 'Caché:',
    tryItOut: 'Probar',
    sending: 'Enviando…',
    copy: 'Copiar',
    copied: '¡Copiado!',
  },

  sources: {
    chainlink:
      'Chainlink es una red de oráculos descentralizada que entrega datos de precios a prueba de manipulaciones de proveedores de datos premium.',
    redstone:
      'RedStone es un oráculo modular que transmite feeds de precios firmados bajo demanda, reduciendo los costos de gas al almacenar datos fuera de la cadena.',
    band: 'Band Protocol agrega datos del mundo real de múltiples fuentes y los pone disponibles en cadena a través de validadores delegados.',
    reflector:
      'Reflector es un oráculo nativo de Stellar que publica precios de activos directamente en la red Stellar.',
    defaultTooltip: '{{source}} contribuyó un feed de precios a este valor agregado.',
  },

  // ── Landing / Hero (#297) ─────────────────────────────────────────────────
  landing: {
    hero: {
      ariaLabel: 'Sección de presentación del mercado',
      liveStatus: 'En vivo · Todos los oráculos activos',
      title: 'Stellar Unified Price Oracle',
      subtitle:
        'Precios de activos en tiempo real y agregados de Chainlink, Redstone, Band y Reflector — transmitidos a tu aplicación vía REST y WebSocket.',
      cta: 'Abrir Panel',
      ctaAriaLabel: 'Abrir el panel del oráculo de precios',
      apiDocs: 'Docs API',
    },
    stats: {
      totalPairs: 'Pares seguidos',
      totalPairsDetail: 'pares de activos monitoreados',
      activeSources: 'Fuentes oracle',
      activeSourcesDetail: 'proveedores de datos activos',
      avgConfidence: 'Confianza media',
      avgConfidenceDetail: 'entre todos los pares',
      highConfidence: 'Alta confianza',
      highConfidenceDetail: 'pares por encima del 90%',
    },
    topPairs: {
      title: 'Principales pares por confianza',
      pairAriaLabel: 'Ver detalles de precio para {{pair}}',
      sources: 'fuentes',
      confidence: 'conf.',
    },
    powered: {
      label: 'Impulsado por',
    },
  },

  // ── Drag-and-drop reordering (#294) ───────────────────────────────────────
  draggableGrid: {
    dragHint: 'Arrastra para reordenar',
    ariaLabel: 'Arrastra para reordenar las tarjetas de precios',
    dropTarget: 'Soltar aquí',
  },

  // ── Touch gestures / Pull-to-refresh (#293) ───────────────────────────────
  wallet: {
    connect: 'Conectar billetera',
    connecting: 'Conectando…',
    disconnect: 'Desconectar',
    installFreighter: 'Instalar Freighter',
    network: 'Red',
    address: 'Dirección',
    balance: 'Saldo',
    balanceUnfunded: 'Sin fondos',
    ariaConnected: 'Billetera conectada: {{address}}',
    gate: {
      title: 'Billetera requerida',
      description:
        'Conecta una billetera Stellar para usar funciones en cadena, como implementar y publicar en el contrato del oráculo.',
    },
  },

  // ── Paleta de comandos ────────────────────────────────────────────────────
  commandPalette: {
    title: 'Paleta de comandos',
    open: 'Abrir la paleta de comandos',
    openShort: 'Buscar',
    placeholder: 'Escribe un comando o busca…',
    noResults: 'Ningún comando coincide con “{{query}}”',
    noResultsHint: 'Prueba con otro término de búsqueda.',
    resultCount_one: '{{count}} comando',
    resultCount_other: '{{count}} comandos',
    hintNavigate: 'Navegar',
    hintExecute: 'Ejecutar',
    hintClose: 'Cerrar',
    categories: {
      navigation: 'Navegación',
      pricePairs: 'Pares de precios',
      filters: 'Filtros y orden',
      alerts: 'Alertas',
      exports: 'Exportar',
      theme: 'Tema',
      savedViews: 'Vistas guardadas',
    },
    nav: {
      webhooks: 'Webhooks',
      security: 'Seguridad',
    },
    filters: {
      clear: 'Borrar todos los filtros',
      allSources: 'Mostrar todas las fuentes',
      sourceOnly: 'Mostrar solo {{source}}',
      updatedWithin: 'Actualizado en {{window}}',
      sortBy: 'Ordenar por {{field}}',
      toggleDirection: 'Invertir la dirección del orden',
    },
    alerts: {
      create: 'Crear una alerta de precio…',
      togglePanel: 'Alternar el panel de alertas',
    },
    exports: {
      csv: 'Exportar como CSV',
      json: 'Exportar como JSON',
      xlsx: 'Exportar como XLSX',
      columns: 'Seleccionar columnas de exportación…',
      disabledNoData: 'No hay datos para exportar',
      disabledRateLimited: 'Límite de exportación alcanzado ({{seconds}}s)',
    },
    theme: {
      light: 'Cambiar al tema claro',
      dark: 'Cambiar al tema oscuro',
      system: 'Usar el tema del sistema',
      toggle: 'Alternar tema claro/oscuro',
    },
  },
} as const

export default es
