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

if (!url || !anon) {
  console.error('Falta SUPABASE_URL o SUPABASE_ANON_KEY en .env');
  process.exit(1);
}

const PASSWORD = 'Prueba123';

const people = [
  { name: 'Ana Ruiz', bio: 'Me gusta el café y las series.', gender: 'female', lookingFor: 'both' },
  { name: 'Bruno Díaz', bio: 'Gym, fútbol y buena conversación.', gender: 'male', lookingFor: 'female' },
  { name: 'Camila Soto', bio: 'Diseño, fotos y viajes cortos.', gender: 'female', lookingFor: 'male' },
  { name: 'Diego Vargas', bio: 'Programo y cocino los fines de semana.', gender: 'male', lookingFor: 'both' },
  { name: 'Elena Mora', bio: 'Libros, playlists y mates.', gender: 'female', lookingFor: 'female' },
  { name: 'Facundo Ríos', bio: 'Música en vivo y asados.', gender: 'male', lookingFor: 'male' },
  { name: 'Gabriela Paz', bio: 'Running y podcasts.', gender: 'female', lookingFor: 'both' },
  { name: 'Hugo Medina', bio: 'Cine, café y board games.', gender: 'male', lookingFor: 'female' },
  { name: 'Isabel Torres', bio: 'Arte, museos y street food.', gender: 'female', lookingFor: 'both' },
  { name: 'Julián Castro', bio: 'Basket y videojuegos.', gender: 'male', lookingFor: 'both' },
  { name: 'Karina López', bio: 'Yoga, plantas y series coreanas.', gender: 'female', lookingFor: 'male' },
  { name: 'Lucas Fernández', bio: 'Surf cuando hay olas.', gender: 'male', lookingFor: 'female' },
  { name: 'Marina Ortiz', bio: 'Fotografía y cafés escondidos.', gender: 'female', lookingFor: 'both' },
  { name: 'Nicolás Bravo', bio: 'Emprendo y escucho jazz.', gender: 'male', lookingFor: 'both' },
  { name: 'Olivia Núñez', bio: 'Idiomas y trekking.', gender: 'female', lookingFor: 'male' },
  { name: 'Pablo Herrera', bio: 'Ciclismo y cocina italiana.', gender: 'male', lookingFor: 'female' },
  { name: 'Renata Silva', bio: 'Danza y teatro independiente.', gender: 'female', lookingFor: 'both' },
  { name: 'Santiago Vega', bio: 'Historia, ajedrez y cerveza artesanal.', gender: 'male', lookingFor: 'both' },
  { name: 'Valentina Cruz', bio: 'Ilustración y gatos.', gender: 'female', lookingFor: 'female' },
  { name: 'Walter Peña', bio: 'Motos, rutas y podcasts tech.', gender: 'male', lookingFor: 'male' },
  { name: 'Ximena Rojas', bio: 'Ciencia, documentales y té.', gender: 'female', lookingFor: 'both' },
  { name: 'Yago Beltrán', bio: 'Skate y fotografía urbana.', gender: 'male', lookingFor: 'both' },
  { name: 'Zoe Aguilar', bio: 'Moda circular y playas.', gender: 'other', lookingFor: 'both' },
  { name: 'Andrés Paredes', bio: 'Negocios, running y networking.', gender: 'male', lookingFor: 'female' },
];

function avatarUrl(name) {
  return `https://api.dicebear.com/9.x/avataaars/png?seed=${encodeURIComponent(name)}&size=256`;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function upsertUser(person, index) {
  const email = `demo${String(index + 1).padStart(2, '0')}@circulo.test`;
  const client = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let userId = null;

  const signUp = await client.auth.signUp({
    email,
    password: PASSWORD,
    options: {
      data: {
        name: person.name,
        bio: person.bio,
        avatar_url: avatarUrl(person.name),
        gender: person.gender,
        looking_for: person.lookingFor,
      },
    },
  });

  if (signUp.error) {
    const login = await client.auth.signInWithPassword({ email, password: PASSWORD });
    if (login.error || !login.data.user) {
      throw new Error(`${email}: ${signUp.error.message} / login: ${login.error?.message}`);
    }
    userId = login.data.user.id;
  } else if (!signUp.data.session || !signUp.data.user) {
    throw new Error(`${email}: sin sesión (¿Confirm email sigue activo?)`);
  } else {
    userId = signUp.data.user.id;
  }

  const { error: profileError } = await client.from('profiles').upsert({
    id: userId,
    name: person.name,
    email,
    bio: person.bio,
    avatar_url: avatarUrl(person.name),
    gender: person.gender,
    looking_for: person.lookingFor,
    updated_at: new Date().toISOString(),
  });

  if (profileError) {
    throw new Error(`${email} perfil: ${profileError.message}`);
  }

  await client.auth.updateUser({
    data: {
      name: person.name,
      bio: person.bio,
      avatar_url: avatarUrl(person.name),
      gender: person.gender,
      looking_for: person.lookingFor,
    },
  });

  await client.auth.signOut({ scope: 'local' });
  return { id: userId, email, name: person.name, gender: person.gender, lookingFor: person.lookingFor };
}

async function asUser(email) {
  const client = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password: PASSWORD,
  });
  if (error || !data.user) {
    throw new Error(`login ${email}: ${error?.message}`);
  }
  return { client, user: data.user };
}

async function ensureFriendship(fromEmail, toId, status) {
  const { client, user } = await asUser(fromEmail);
  const { data: existing } = await client
    .from('friendships')
    .select('id, status')
    .eq('requester_id', user.id)
    .eq('addressee_id', toId)
    .maybeSingle();

  if (existing) {
    if (existing.status !== status) {
      await client
        .from('friendships')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', existing.id);
    }
  } else {
    const { error } = await client.from('friendships').insert({
      requester_id: user.id,
      addressee_id: toId,
      status,
    });
    if (error && error.code !== '23505') {
      throw new Error(`friendship ${fromEmail} -> ${toId}: ${error.message}`);
    }
  }
  await client.auth.signOut({ scope: 'local' });
}

async function sendMessage(fromEmail, chatId, body) {
  const { client, user } = await asUser(fromEmail);
  const { error } = await client.from('messages').insert({
    chat_id: chatId,
    sender_id: user.id,
    body,
  });
  if (error) {
    throw new Error(`message ${fromEmail}: ${error.message}`);
  }
  await client.auth.signOut({ scope: 'local' });
}

async function main() {
  console.log(`Creando/actualizando ${people.length} usuarios de prueba...`);
  const created = [];

  for (let i = 0; i < people.length; i += 1) {
    process.stdout.write(`[${i + 1}/${people.length}] ${people[i].name}... `);
    try {
      const user = await upsertUser(people[i], i);
      created.push(user);
      console.log(`OK (${user.email})`);
    } catch (error) {
      console.log(`FAIL ${error.message}`);
    }
    await sleep(900);
  }

  if (created.length < 4) {
    console.error('Muy pocos usuarios creados; aborto relaciones.');
    process.exit(1);
  }

  console.log('\nCreando amistades, solicitudes y mensajes...');

  const acceptedPairs = [
    [0, 1],
    [0, 2],
    [1, 3],
    [2, 4],
    [5, 6],
    [7, 8],
    [9, 10],
    [11, 12],
  ];

  for (const [a, b] of acceptedPairs) {
    if (!created[a] || !created[b]) continue;
    await ensureFriendship(created[a].email, created[b].id, 'pending');
    await sleep(300);
    const { client, user } = await asUser(created[b].email);
    const { data: row } = await client
      .from('friendships')
      .select('id')
      .eq('requester_id', created[a].id)
      .eq('addressee_id', user.id)
      .maybeSingle();
    if (row?.id) {
      await client
        .from('friendships')
        .update({ status: 'accepted', updated_at: new Date().toISOString() })
        .eq('id', row.id);
    }
    await client.auth.signOut({ scope: 'local' });
    await sleep(300);
  }

  const pendingPairs = [
    [3, 0],
    [4, 0],
    [5, 1],
    [6, 1],
    [8, 2],
    [13, 0],
    [14, 1],
    [15, 2],
  ];
  for (const [a, b] of pendingPairs) {
    if (!created[a] || !created[b]) continue;
    await ensureFriendship(created[a].email, created[b].id, 'pending');
    await sleep(250);
  }

  for (const [a, b] of [
    [0, 20],
    [1, 21],
    [2, 22],
  ]) {
    if (!created[a] || !created[b]) continue;
    await ensureFriendship(created[a].email, created[b].id, 'passed');
    await sleep(250);
  }

  const { client: c0 } = await asUser(created[0].email);
  const { data: chats } = await c0.from('chats').select('id, friendship_id').limit(10);
  await c0.auth.signOut({ scope: 'local' });

  if (chats?.length) {
    for (let i = 0; i < Math.min(chats.length, 4); i += 1) {
      const chatId = chats[i].id;
      await sendMessage(created[0].email, chatId, '¡Hola! ¿Cómo va todo?');
      await sleep(250);
      const peer = created[i + 1] ?? created[1];
      await sendMessage(peer.email, chatId, `Hola ${created[0].name}, todo bien por acá.`);
      await sleep(250);
    }
  }

  console.log('\nListo.');
  console.log(`Usuarios: ${created.length}`);
  console.log(`Contraseña de todos: ${PASSWORD}`);
  console.log('Ejemplos:');
  for (const u of created.slice(0, 5)) {
    console.log(`  ${u.email} · ${u.gender} · busca ${u.lookingFor}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
