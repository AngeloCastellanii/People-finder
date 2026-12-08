import { createClient } from '@supabase/supabase-js';
import { existsSync, readFileSync } from 'node:fs';

function parseEnv(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    values[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return values;
}

const env = existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {};
const url = env.SUPABASE_URL;
const anon = env.SUPABASE_ANON_KEY;
const PASSWORD = 'Prueba123';

if (!url || !anon) {
  console.error('Falta SUPABASE_URL o SUPABASE_ANON_KEY en .env');
  process.exit(1);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function demoImage(seed) {
  return `https://picsum.photos/seed/${encodeURIComponent(seed)}/640/480`;
}

async function asUser(email) {
  const client = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (error || !data.user) {
    throw new Error(`login ${email}: ${error?.message}`);
  }
  return { client, user: data.user };
}

async function openChat(client, friendId) {
  const { data, error } = await client.rpc('open_friend_chat', { friend_id: friendId });
  if (!error && typeof data === 'string') {
    return data;
  }

  const me = (await client.auth.getUser()).data.user?.id;
  const filter = `and(requester_id.eq.${me},addressee_id.eq.${friendId}),and(requester_id.eq.${friendId},addressee_id.eq.${me})`;
  const { data: friendships } = await client
    .from('friendships')
    .select('id')
    .eq('status', 'accepted')
    .or(filter)
    .limit(1);
  const friendshipId = friendships?.[0]?.id;
  if (!friendshipId) {
    return null;
  }
  const { data: chat } = await client
    .from('chats')
    .select('id')
    .eq('friendship_id', friendshipId)
    .maybeSingle();
  return chat?.id ?? null;
}

async function chatMessageCount(client, chatId) {
  const { count } = await client
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .eq('chat_id', chatId);
  return count ?? 0;
}

async function post(client, chatId, senderId, body, imageUrl = null) {
  const { error } = await client.from('messages').insert({
    chat_id: chatId,
    sender_id: senderId,
    body: body ?? '',
    image_url: imageUrl,
  });
  if (error) {
    throw new Error(error.message);
  }
}

const threads = [
  {
    a: 'demo01@circulo.test',
    b: 'demo02@circulo.test',
    lines: [
      { from: 'a', body: '¡Hola Bruno! Vi que te gusta el gym 💪' },
      { from: 'b', body: 'Hola Ana! Sí, casi todos los días. ¿Tú qué planes traes?' },
      { from: 'a', body: 'Estaba pensando en un café este finde y charlar un rato.' },
      { from: 'b', body: 'Dale, me late. ¿Conoces alguno tranquilo?' },
      { from: 'a', body: 'Te mando una foto del lugar 👇', image: 'cafe-ana' },
      { from: 'b', body: 'Se ve genial. ¿Sábado a las 5?' },
      { from: 'a', body: 'Perfecto. ¡Ahí nos vemos!' },
    ],
  },
  {
    a: 'demo01@circulo.test',
    b: 'demo03@circulo.test',
    lines: [
      { from: 'a', body: 'Camilaaa, tus fotos de viaje están preciosas.' },
      { from: 'b', body: 'Gracias Ana ✨ ¿También te gusta viajar?' },
      { from: 'a', body: 'Mucho. Estoy armando una lista de escapes cortos.' },
      { from: 'b', body: 'Mira este pueblo, quedé enamorada', image: 'pueblo-camila' },
      { from: 'a', body: '¡Qué luz! ¿Fuiste sola o con amigos?' },
      { from: 'b', body: 'Con una amiga. La próxima te sumas si quieres.' },
      { from: 'a', body: 'Me apunto. Contame más cuando puedas.' },
    ],
  },
  {
    a: 'demo01@circulo.test',
    b: 'demo04@circulo.test',
    lines: [
      { from: 'b', body: 'Ana, ¿sigues programando en Angular?' },
      { from: 'a', body: 'Sí 😅 ahora metida en una app de amigos.' },
      { from: 'b', body: 'Qué coincidencia, yo también. Si quieres te paso tips de Ionic.' },
      { from: 'a', body: '¡Los acepto! También cocino los fines, por si hace falta un break.' },
      { from: 'b', body: 'Trato hecho. Pasta el domingo?' },
      { from: 'a', body: 'Hecho. Te aviso el menú.' },
    ],
  },
  {
    a: 'demo02@circulo.test',
    b: 'demo04@circulo.test',
    lines: [
      { from: 'a', body: 'Diego, ¿entrenas o solo código?' },
      { from: 'b', body: 'Los dos. Aunque el gym me gana algunos días 😂' },
      { from: 'a', body: 'Vamos juntos mañana temprano?' },
      { from: 'b', body: '7am me sirve. Te mando la ruta', image: 'ruta-gym' },
      { from: 'a', body: 'Recibido. Nos vemos ahí.' },
    ],
  },
  {
    a: 'demo03@circulo.test',
    b: 'demo05@circulo.test',
    lines: [
      { from: 'a', body: 'Elena, ¿qué estás leyendo ahora?' },
      { from: 'b', body: 'Una novela corta y un ensayo de diseño.' },
      { from: 'a', body: 'Pásame el de diseño cuando puedas.' },
      { from: 'b', body: 'Claro. También armo playlists para leer, te gusta?' },
      { from: 'a', body: 'Me encanta. Mandame una.' },
      { from: 'b', body: 'Esta es mi tapa favorita del mes', image: 'libro-elena' },
    ],
  },
  {
    a: 'demo06@circulo.test',
    b: 'demo07@circulo.test',
    lines: [
      { from: 'a', body: 'Gabriela, correr y podcasts: combo perfecto.' },
      { from: 'b', body: 'Total. ¿Haces running de mañana o tarde?' },
      { from: 'a', body: 'Mañana. Si quieres te sumo a un grupito.' },
      { from: 'b', body: 'Voy. Mándame el punto de encuentro.' },
      { from: 'a', body: 'Parque central, entrada norte', image: 'parque-facu' },
      { from: 'b', body: 'Ahí estaré 🏃‍♀️' },
    ],
  },
  {
    a: 'demo08@circulo.test',
    b: 'demo09@circulo.test',
    lines: [
      { from: 'a', body: 'Isabel, ¿viste la expo nueva del museo?' },
      { from: 'b', body: 'Todavía no. ¿Vamos el viernes?' },
      { from: 'a', body: 'Sí. Después street food cerca.' },
      { from: 'b', body: 'Planazo. Te paso una foto del cartel', image: 'museo-isa' },
      { from: 'a', body: 'Listo, agendado.' },
    ],
  },
  {
    a: 'demo10@circulo.test',
    b: 'demo11@circulo.test',
    lines: [
      { from: 'a', body: 'Karina, basket o yoga: ¿cuál gana hoy?' },
      { from: 'b', body: 'Yoga 😌 pero miro el partido después.' },
      { from: 'a', body: 'Jajaja equilibrio total.' },
      { from: 'b', body: 'Si quieres te enseño una rutina corta.' },
      { from: 'a', body: 'Dale, mándame captura', image: null },
      { from: 'b', body: 'Aquí va una referencia visual', image: 'yoga-karina' },
      { from: 'a', body: 'Genial, mañana la pruebo.' },
    ],
  },
  {
    a: 'demo12@circulo.test',
    b: 'demo13@circulo.test',
    lines: [
      { from: 'a', body: 'Marina, hay olas decentes el sábado.' },
      { from: 'b', body: '¿En serio? Quiero fotos sí o sí.' },
      { from: 'a', body: 'Voy con la tabla. ¿Te sumas a mirar desde la orilla?' },
      { from: 'b', body: 'Voy con la cámara 📷' },
      { from: 'a', body: 'Así se veía ayer', image: 'olas-lucas' },
      { from: 'b', body: 'Impresionante. Nos vemos temprano.' },
    ],
  },
  {
    a: 'demo01@circulo.test',
    b: 'demo07@circulo.test',
    // puede no ser amistad aún: el script intenta abrir; si falla, salta
    lines: [
      { from: 'b', body: 'Ana, vi tu perfil. ¿Corremos juntas algún día?' },
      { from: 'a', body: 'Me encantaría. ¿Rutas cortas o largas?' },
      { from: 'b', body: 'Cortas entre semana, largas el domingo.' },
      { from: 'a', body: 'Perfecto. Empezamos con 5k?' },
      { from: 'b', body: 'Trato. Te paso mi playlist de carrera', image: 'run-gabi' },
    ],
  },
];

async function ensureAccepted(emailA, emailB) {
  const { client: ca, user: ua } = await asUser(emailA);
  const { client: cb, user: ub } = await asUser(emailB);

  // Buscar amistad en cualquier sentido
  const filter = `and(requester_id.eq.${ua.id},addressee_id.eq.${ub.id}),and(requester_id.eq.${ub.id},addressee_id.eq.${ua.id})`;
  const { data: existing } = await ca
    .from('friendships')
    .select('id, status, requester_id, addressee_id')
    .or(filter)
    .maybeSingle();

  if (existing?.status === 'accepted') {
    await ca.auth.signOut({ scope: 'local' });
    await cb.auth.signOut({ scope: 'local' });
    return true;
  }

  if (!existing) {
    const { error } = await ca.from('friendships').insert({
      requester_id: ua.id,
      addressee_id: ub.id,
      status: 'pending',
    });
    if (error && error.code !== '23505') {
      await ca.auth.signOut({ scope: 'local' });
      await cb.auth.signOut({ scope: 'local' });
      throw new Error(`crear amistad ${emailA}->${emailB}: ${error.message}`);
    }
  }

  // Aceptar como addressee
  const { data: pending } = await cb
    .from('friendships')
    .select('id')
    .eq('requester_id', ua.id)
    .eq('addressee_id', ub.id)
    .eq('status', 'pending')
    .maybeSingle();

  if (pending?.id) {
    await cb
      .from('friendships')
      .update({ status: 'accepted', updated_at: new Date().toISOString() })
      .eq('id', pending.id);
  } else if (existing?.status === 'pending' && existing.addressee_id === ua.id) {
    await ca
      .from('friendships')
      .update({ status: 'accepted', updated_at: new Date().toISOString() })
      .eq('id', existing.id);
  }

  await ca.auth.signOut({ scope: 'local' });
  await cb.auth.signOut({ scope: 'local' });
  return true;
}

async function seedThread(thread) {
  process.stdout.write(`${thread.a} ↔ ${thread.b}... `);
  await ensureAccepted(thread.a, thread.b);
  await sleep(200);

  const { client: ca, user: ua } = await asUser(thread.a);
  const { client: cb, user: ub } = await asUser(thread.b);

  const chatId = await openChat(ca, ub.id);
  if (!chatId) {
    console.log('SKIP (sin chat)');
    await ca.auth.signOut({ scope: 'local' });
    await cb.auth.signOut({ scope: 'local' });
    return false;
  }

  const existing = await chatMessageCount(ca, chatId);
  if (existing >= thread.lines.length) {
    console.log(`SKIP (ya tiene ${existing} msgs)`);
    await ca.auth.signOut({ scope: 'local' });
    await cb.auth.signOut({ scope: 'local' });
    return true;
  }

  for (const line of thread.lines) {
    const fromA = line.from === 'a';
    const client = fromA ? ca : cb;
    const senderId = fromA ? ua.id : ub.id;
    const imageUrl = line.image ? demoImage(line.image) : null;
    await post(client, chatId, senderId, line.body || '', imageUrl);
    await sleep(120);
  }

  await ca.auth.signOut({ scope: 'local' });
  await cb.auth.signOut({ scope: 'local' });
  console.log(`OK (${thread.lines.length} msgs)`);
  return true;
}

async function main() {
  console.log(`Sembrando ${threads.length} conversaciones demo...\n`);
  let ok = 0;
  for (const thread of threads) {
    try {
      if (await seedThread(thread)) {
        ok += 1;
      }
    } catch (error) {
      console.log(`FAIL ${error.message}`);
    }
    await sleep(400);
  }

  console.log(`\nListo: ${ok}/${threads.length} chats con historial.`);
  console.log('Entra con demo01@circulo.test / Prueba123');
  console.log('Revisa Amigos → Chat y la pestaña Chats.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
