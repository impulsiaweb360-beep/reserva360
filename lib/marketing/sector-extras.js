// Contenido adicional y específico de cada landing sectorial (SEO, fase 4).
// Regla: solo funciones que Reserva360 tiene hoy. Sin cifras, clientes ni testimonios inventados.
// Las duraciones de los servicios son EJEMPLOS configurables, no datos de clientes reales.

export const SECTOR_EXTRAS = {
  'software-reservas-fisioterapeutas': {
    seoTitle: 'Software para fisioterapeutas y agenda online | Reserva360',
    dayTitle: 'El día a día de una consulta de fisioterapia',
    day: 'Entre paciente y paciente apenas hay cinco minutos, y es justo cuando suena el teléfono para pedir, mover o anular sesiones. Muchos tratamientos se reservan semana a semana y cada cambio obliga a revisar la agenda a mano. Con la agenda online, el paciente reserva su próxima sesión desde el móvil y tú solo miras el calendario al empezar el día.',
    services: [['Primera valoración', 60], ['Sesión de fisioterapia', 45], ['Punción seca', 30], ['Drenaje linfático', 50], ['Revisión', 30]],
    beforeAfter: [
      ['Pides al paciente que llame para su próxima sesión', 'Reserva la siguiente sesión desde el enlace en un minuto'],
      ['Contestas el teléfono con las manos ocupadas', 'Las reservas entran solas mientras tratas'],
      ['Huecos muertos entre sesiones de distinta duración', 'Solo se ofrecen horas en las que la sesión cabe completa'],
    ],
    notFor: 'Reserva360 no es un programa de historia clínica: guarda contacto, historial de citas y notas breves. Para informes clínicos necesitarás tu software sanitario habitual.',
    faqs: [
      { q: '¿Puedo dejar que el paciente elija fisioterapeuta?', a: 'Sí. En la reserva puede elegir profesional o dejar que el sistema le asigne a quien esté libre a esa hora.' },
      { q: '¿Qué pasa si un paciente cancela su sesión?', a: 'Si cancela desde el enlace de la confirmación, el hueco se libera al momento y otro paciente puede reservarlo.' },
    ],
    posts: ['ventajas-agenda-online-fisioterapeutas', 'reducir-ausencias-recordatorios-whatsapp', 'que-debe-tener-programa-gestion-citas'],
  },
  'programa-citas-peluquerias': {
    seoTitle: 'Programa de citas para peluquerías | Reserva360',
    dayTitle: 'El reto de la agenda en una peluquería',
    day: 'Un corte de caballero, un tinte con tiempo de exposición y unas mechas pueden convivir en la misma mañana, cada uno con su estilista. Si la agenda no conoce la duración real de cada servicio, aparecen solapes o se pierden huecos. Además, muchas clientas piden cita por WhatsApp o Instagram fuera de horario y esperan respuesta.',
    services: [['Corte de caballero', 30], ['Corte y peinado', 45], ['Tinte raíz', 90], ['Mechas', 120], ['Peinado de evento', 60]],
    beforeAfter: [
      ['Calculas de cabeza si un tinte cabe antes del cierre', 'El sistema solo ofrece las horas en las que el servicio entra entero'],
      ['Mensajes de Instagram y WhatsApp para dar hora', 'La clienta elige servicio, estilista y hora desde tu enlace'],
      ['Libreta compartida entre estilistas', 'Cada estilista con su horario y su agenda'],
    ],
    notFor: 'Reserva360 no gestiona el stock de productos ni emite facturas: se centra en las citas, el equipo y los clientes.',
    faqs: [
      { q: '¿Puede cada estilista tener su propio horario?', a: 'Sí. Cada profesional tiene su horario, sus días libres y, en los planes Pro y Business, sus vacaciones. El sistema no ofrece horas en las que no trabaja.' },
      { q: '¿Las clientas pueden reservar desde Instagram?', a: 'Sí. Pon tu enlace de reservas en la biografía de Instagram: abre tu página de reservas y la clienta reserva sin crear cuenta.' },
    ],
    posts: ['como-organizar-citas-peluqueria', 'como-gestionar-horarios-varios-empleados', 'que-debe-tener-programa-gestion-citas'],
  },
  'software-reservas-centros-estetica': {
    seoTitle: 'Software de reservas para centros de estética | Reserva360',
    dayTitle: 'Por qué la agenda de un centro de estética es distinta',
    day: 'Los tratamientos duran desde quince minutos hasta casi dos horas, y una ausencia en un tratamiento largo deja un hueco difícil de recuperar. Por eso en estética tienen especial sentido la señal al reservar en los tratamientos largos y los recordatorios del día antes.',
    services: [['Depilación de piernas', 30], ['Limpieza facial', 60], ['Manicura semipermanente', 45], ['Tratamiento corporal', 75], ['Masaje relajante', 60]],
    beforeAfter: [
      ['Una ausencia en un tratamiento de una hora', 'Señal opcional al reservar en los tratamientos que elijas (plan Business)'],
      ['Reservas por teléfono durante los tratamientos', 'Página de reservas abierta 24 horas'],
      ['Dudas sobre qué tratamiento reservó cada clienta', 'Confirmación con servicio, día, hora y profesional'],
    ],
    notFor: 'Reserva360 no vende bonos ni controla sesiones prepagadas: cada cita se reserva de forma individual.',
    faqs: [
      { q: '¿Puedo pedir señal solo en algunos tratamientos?', a: 'Sí, en el plan Business. Eliges por servicio si se paga en el centro, se paga online o se pide una señal, con tu propia cuenta de Stripe.' },
      { q: '¿Puedo mostrar el precio de cada tratamiento?', a: 'Sí. Cada servicio tiene su duración y su precio, y la clienta los ve antes de confirmar.' },
    ],
    posts: ['como-gestionar-reservas-centro-estetica', 'reducir-ausencias-recordatorios-whatsapp', 'mejores-apps-gestion-citas-control-reservas'],
  },
  'programa-gestion-veterinarias': {
    seoTitle: 'Programa de citas para clínicas veterinarias | Reserva360',
    dayTitle: 'Las citas en una clínica veterinaria',
    day: 'Consultas, vacunas, revisiones y peluquería canina tienen duraciones muy distintas, y los dueños suelen llamar justo en las horas de más trabajo. Las vacunas y revisiones periódicas se olvidan con facilidad, y un recordatorio del día antes ayuda a que el dueño acuda o avise a tiempo.',
    services: [['Consulta general', 20], ['Vacunación', 15], ['Revisión anual', 30], ['Peluquería canina', 90], ['Primera visita de cachorro', 30]],
    beforeAfter: [
      ['Teléfono saturado en las horas punta', 'Los dueños reservan online a cualquier hora'],
      ['Vacunas y revisiones olvidadas', 'Recordatorio el día antes por email y WhatsApp (planes Pro y Business)'],
      ['Peluquería y consulta en la misma libreta', 'Servicios con su duración y agenda por profesional'],
    ],
    notFor: 'Reserva360 no gestiona historiales veterinarios, cartillas ni farmacia. Guarda los datos de contacto del dueño, su historial de citas y notas breves (por ejemplo, el nombre de la mascota).',
    faqs: [
      { q: '¿Puedo separar las citas de consulta y de peluquería canina?', a: 'Sí. Crea cada servicio con su duración y asígnalo a los profesionales que lo realizan; cada uno tendrá su agenda.' },
      { q: '¿Dónde anoto el nombre de la mascota?', a: 'En las notas de la ficha del cliente, que ves cada vez que reserva.' },
    ],
    posts: ['reducir-ausencias-recordatorios-whatsapp', 'como-automatizar-citas-negocio', 'que-debe-tener-programa-gestion-citas'],
  },
  'agenda-online-nutricionistas': {
    seoTitle: 'Agenda online para nutricionistas y dietistas | Reserva360',
    dayTitle: 'La consulta de nutrición, cita a cita',
    day: 'El seguimiento es la base de tu trabajo: una primera consulta larga y revisiones periódicas más cortas. Si el paciente tiene que escribirte para cada revisión, se acumulan mensajes y algunas revisiones no llegan a reservarse. Con tu enlace, reserva la siguiente él mismo.',
    services: [['Primera consulta', 60], ['Revisión', 30], ['Revisión con medición', 40], ['Consulta de seguimiento online', 30]],
    beforeAfter: [
      ['Mensajes de ida y vuelta para cada revisión', 'El paciente reserva la siguiente revisión desde tu enlace'],
      ['Revisiones que se retrasan semanas', 'Recordatorio el día antes (planes Pro y Business)'],
      ['Agenda repartida entre consulta y otros centros', 'Tus días y horas de consulta, en un solo calendario'],
    ],
    notFor: 'Reserva360 no elabora dietas ni guarda mediciones o historias clínicas: organiza las citas y los datos de contacto de tus pacientes.',
    faqs: [
      { q: '¿Puedo tener citas de distinta duración para primera visita y revisión?', a: 'Sí. Cada servicio tiene su propia duración y el sistema calcula los huecos según el servicio elegido.' },
      { q: '¿Y si paso consulta solo algunos días?', a: 'Configura tu horario con los días y horas en los que atiendes; solo se ofrecerán esos huecos.' },
    ],
    posts: ['reducir-ausencias-recordatorios-whatsapp', 'agenda-papel-o-software-reservas', 'mejores-apps-gestion-citas-control-reservas'],
  },
  'software-reservas-barberias': {
    seoTitle: 'Software de reservas para barberías | Reserva360',
    dayTitle: 'Así es la agenda de una barbería',
    day: 'Citas cortas y seguidas, clientes que quieren siempre a su barbero y mensajes de WhatsApp a cualquier hora para pedir hueco "para hoy". Cada mensaje que contestas con la máquina en la mano es tiempo que no cortas. Con la reserva online y por WhatsApp, el cliente ve los huecos libres del barbero que quiere y reserva solo.',
    services: [['Corte', 30], ['Corte y barba', 45], ['Arreglo de barba', 20], ['Afeitado clásico', 30], ['Corte infantil', 20]],
    beforeAfter: [
      ['WhatsApps constantes pidiendo hueco', 'Asistente con botones en tu WhatsApp Business (planes Pro y Business)'],
      ['Clientes que esperan sin saber cuándo les toca', 'Cada cliente con su hora reservada con su barbero'],
      ['Huecos que se pierden por olvidos', 'Recordatorio el día antes (planes Pro y Business)'],
    ],
    notFor: 'Reserva360 no gestiona colas de espera sin cita ni cobros en el local: se centra en las citas reservadas.',
    faqs: [
      { q: '¿El cliente puede elegir a su barbero?', a: 'Sí. Elige barbero al reservar y solo ve los huecos libres de ese barbero.' },
      { q: '¿Puedo cerrar la agenda un día concreto?', a: 'Los días que no abres se marcan en tu horario semanal. Para cerrar fechas sueltas (vacaciones o festivos) usa el bloqueo de días de los planes Pro y Business.' },
    ],
    posts: ['reducir-ausencias-recordatorios-whatsapp', 'como-conseguir-mas-reservas-negocio', 'que-debe-tener-programa-gestion-citas'],
  },
  'agenda-online-entrenadores-personales': {
    seoTitle: 'Agenda online para entrenadores personales | Reserva360',
    dayTitle: 'Organizar sesiones cuando entrenas a otros',
    day: 'Cuando entrenas a alguien no puedes mirar el móvil, y los cambios de última hora son constantes. Además, tus clientes suelen repetir cada semana a la misma hora. Una agenda online te permite cerrar huecos fijos, que el cliente gestione sus cambios y ver de un vistazo qué sesiones tienes cobradas.',
    services: [['Sesión individual', 60], ['Sesión de prueba', 45], ['Valoración inicial', 45], ['Sesión en pareja', 60]],
    beforeAfter: [
      ['Cambios de hora por mensaje durante las sesiones', 'El cliente cambia su sesión desde el enlace'],
      ['Dudas sobre quién ha pagado', 'Marca cada sesión como pagada'],
      ['Horarios en notas del móvil', 'Tus horas libres, publicadas y siempre actualizadas'],
    ],
    notFor: 'Reserva360 no crea planes de entrenamiento ni gestiona clases colectivas con aforo: está pensado para sesiones con cita.',
    faqs: [
      { q: '¿Puedo poner mis horas solo en ciertos días?', a: 'Sí. Configura tu horario con los días y franjas en las que entrenas; fuera de ellas no se puede reservar.' },
      { q: '¿Puedo cobrar la sesión por adelantado?', a: 'Sí, en el plan Business, con tu propia cuenta de Stripe. En cualquier plan puedes marcar manualmente las sesiones pagadas.' },
    ],
    posts: ['como-ahorrar-tiempo-gestionando-reservas', 'como-automatizar-citas-negocio', 'mejores-apps-gestion-citas-control-reservas'],
  },
  'software-gestion-clinicas': {
    seoTitle: 'Software de citas para clínicas y consultas | Reserva360',
    dayTitle: 'Coordinar varias agendas en una clínica',
    day: 'Cada profesional tiene su especialidad, sus días de consulta y sus vacaciones, y la recepción tiene que encajarlo todo mientras atiende el teléfono. Las citas se piden con semanas de antelación, lo que aumenta los olvidos. Centralizar las agendas y dejar que el paciente reserve y cambie solo libera a recepción.',
    services: [['Primera consulta', 30], ['Consulta de revisión', 20], ['Consulta de especialidad', 40], ['Tratamiento', 60]],
    beforeAfter: [
      ['Recepción saturada de llamadas', 'Los pacientes reservan, cambian y cancelan desde un enlace'],
      ['Agendas por profesional en sitios distintos', 'Calendario conjunto con la agenda de cada profesional'],
      ['Citas olvidadas con semanas de antelación', 'Recordatorio el día antes (planes Pro y Business)'],
    ],
    notFor: 'Reserva360 no sustituye a un software clínico: no guarda historias clínicas, informes ni facturación. En el plan Business puedes añadir todos los profesionales que necesites.',
    faqs: [
      { q: '¿Cada profesional puede ver solo su agenda?', a: 'Sí. Puedes dar acceso a cada profesional para que consulte su propia agenda, y la dirección ve la de todo el equipo.' },
      { q: '¿Sirve para varias especialidades?', a: 'Sí. Crea los servicios de cada especialidad y asígnalos a los profesionales que los atienden.' },
    ],
    posts: ['como-reducir-ausencias-clientes-clinica', 'como-gestionar-horarios-varios-empleados', 'mejores-apps-gestion-citas-control-reservas'],
  },
};

export const getSectorExtras = (slug) => SECTOR_EXTRAS[slug] || null;
