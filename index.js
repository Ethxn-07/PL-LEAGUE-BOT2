const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  SlashCommandBuilder,
  REST,
  Routes
} = require('discord.js');

const { QuickDB } = require('quick.db');

const db = new QuickDB();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

require('dotenv').config();


// =======================
// PON TUS DATOS AQUÍ
// =======================

const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;

// =======================
// MULTIPLICADORES
// =======================

function getMultiplier(top) {

  if (top === 1) {
    return 1.6;
  }

  if (top >= 2 && top <= 5) {
    return 1.4;
  }

  if (top >= 6 && top <= 10) {
    return 1.2;
  }

  if (top >= 11 && top <= 16) {
    return 1;
  }

  return 1;

}

// =======================
// SLASH COMMANDS
// =======================

const commands = [

  new SlashCommandBuilder()
    .setName('submit')
    .setDescription('Reportar partida')

    .addStringOption(option =>
      option.setName('team')
        .setDescription('Nombre del team')
        .setRequired(true))

    .addIntegerOption(option =>
      option.setName('top')
        .setDescription('Placement')
        .setRequired(true))

    .addStringOption(option =>
      option.setName('player1')
        .setDescription('Jugador 1')
        .setRequired(true))

    .addIntegerOption(option =>
      option.setName('kills1')
        .setDescription('Kills jugador 1')
        .setRequired(true))

    .addStringOption(option =>
      option.setName('player2')
        .setDescription('Jugador 2')
        .setRequired(true))

    .addIntegerOption(option =>
      option.setName('kills2')
        .setDescription('Kills jugador 2')
        .setRequired(true))

    .addStringOption(option =>
      option.setName('player3')
        .setDescription('Jugador 3')
        .setRequired(true))

    .addIntegerOption(option =>
      option.setName('kills3')
        .setDescription('Kills jugador 3')
        .setRequired(true))

].map(command => command.toJSON());

// =======================
// REGISTRAR COMMANDS
// =======================

const rest = new REST({ version: '10' }).setToken(TOKEN);

(async () => {

  try {

    await rest.put(
      Routes.applicationCommands(CLIENT_ID),
      { body: commands }
    );

    console.log('Slash Commands cargados');

  } catch (error) {
    console.error(error);
  }

})();

// =======================
// BOT READY
// =======================

client.once('ready', () => {
  console.log(`Bot online: ${client.user.tag}`);
});

// =======================
// SUBMIT MATCH
// =======================

client.on('interactionCreate', async interaction => {

  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === 'submit') {

    const team = interaction.options.getString('team');
    const top = interaction.options.getInteger('top');

    const player1 = interaction.options.getString('player1');
    const kills1 = interaction.options.getInteger('kills1');

    const player2 = interaction.options.getString('player2');
    const kills2 = interaction.options.getInteger('kills2');

    const player3 = interaction.options.getString('player3');
    const kills3 = interaction.options.getInteger('kills3');

    // =======================
    // CALCULAR KILLS
    // =======================

    const totalKills = kills1 + kills2 + kills3;

    // =======================
    // MULTIPLICADOR
    // =======================

    const multiplier = getMultiplier(top);

    // =======================
    // PUNTOS TOTALES
    // =======================

    const totalPoints = Math.round(totalKills * multiplier);

    // =======================
    // GUARDAR TEAM
    // =======================

    const oldTeam = await db.get(`team_${team}`) || {
      points: 0,
      kills: 0
    };

    oldTeam.points += totalPoints;
    oldTeam.kills += totalKills;

    await db.set(`team_${team}`, oldTeam);

    // =======================
    // GUARDAR PLAYERS
    // =======================

    const players = [
      { name: player1, kills: kills1 },
      { name: player2, kills: kills2 },
      { name: player3, kills: kills3 }
    ];

    for (const player of players) {

      const oldPlayer = await db.get(`player_${player.name}`) || {
        kills: 0
      };

      oldPlayer.kills += player.kills;

      await db.set(`player_${player.name}`, oldPlayer);

    }

    // =======================
    // EMBED
    // =======================

    const embed = new EmbedBuilder()
      .setTitle('PARTIDA REPORTADA')
      .setColor('Red')
      .addFields(
        { name: 'Team', value: team, inline: true },
        { name: 'Top', value: `${top}`, inline: true },
        { name: 'Kills Totales', value: `${totalKills}`, inline: true },
        { name: 'Multiplicador', value: `x${multiplier}`, inline: true },
        { name: 'Puntos Ganados', value: `${totalPoints}`, inline: true }
      );

    await interaction.reply({
      embeds: [embed]
    });

  }

});

// =======================
// LEADERBOARD
// =======================

client.on('messageCreate', async message => {

  if (message.author.bot) return;

  // =======================
  // LEADERBOARD
  // =======================

  if (message.content === '!leaderboard PL') {

    const all = await db.all();

    const teams = all
      .filter(data => data.id.startsWith('team_'))
      .map(data => ({
        name: data.id.replace('team_', ''),
        points: data.value.points,
        kills: data.value.kills
      }))
      .sort((a, b) => b.points - a.points)
      .slice(0, 10);

    let description = '';

    teams.forEach((team, index) => {

      description += `#${index + 1} ${team.name}\n`;
      description += `Points: ${team.points} | Kills: ${team.kills}\n\n`;

    });

    const embed = new EmbedBuilder()
      .setTitle('PL LEAGUE LEADERBOARD')
      .setColor('Red')
      .setDescription(description || 'No hay datos.');

    await message.reply({
      embeds: [embed]
    });

  }

  // =======================
  // MVP
  // =======================

  if (message.content === '!mvp') {

    const all = await db.all();

    const players = all
      .filter(data => data.id.startsWith('player_'))
      .map(data => ({
        name: data.id.replace('player_', ''),
        kills: data.value.kills
      }))
      .sort((a, b) => b.kills - a.kills)
      .slice(0, 10);

    let description = '';

    players.forEach((player, index) => {

      description += `#${index + 1} ${player.name}\n`;
      description += `Kills: ${player.kills}\n\n`;

    });

    const embed = new EmbedBuilder()
      .setTitle('MVP PLAYERS')
      .setColor('Gold')
      .setDescription(description || 'No hay datos.');

    await message.reply({
      embeds: [embed]
    });

  }

});

// =======================
// LOGIN
// =======================

client.login(TOKEN);