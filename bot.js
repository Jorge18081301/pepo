const { Client, GatewayIntentBits, Partials, EmbedBuilder } = require('discord.js');

// --- CONFIGURACIÓN ---
// ¡Reemplaza estos valores con los tuyos!
const TOKEN = "AQUÍ_VA_EL_TOKEN_SECRETO_DE_TU_BOT"; 
const GUILD_ID = "ID_DE_TU_SERVIDOR_DE_DISCORD";       // ID de tu servidor
const WHITELIST_ROLE_ID = "ID_DEL_ROL_DE_WHITELIST";  // ID del rol que se dará al aceptar
const ADMIN_CHANNEL_ID = "ID_DEL_CANAL_DONDE_LLEGAN_LAS_SOLICITUDES"; // ID del canal de admins
const APPROVE_EMOJI = '✅'; // Emoji para aprobar

// --- FIN DE LA CONFIGURACIÓN ---


const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.MessageContent
    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction],
});

client.once('ready', () => {
    console.log(`¡Bot conectado como ${client.user.tag}!`);
    console.log(`Vigilando el canal: ${ADMIN_CHANNEL_ID} para el emoji: ${APPROVE_EMOJI}`);
});

client.on('messageReactionAdd', async (reaction, user) => {
    // Ignorar reacciones del propio bot
    if (user.bot) return;

    // Asegurarse de que la reacción está completa
    if (reaction.partial) {
        try {
            await reaction.fetch();
        } catch (error) {
            console.error('No se pudo obtener la reacción completa:', error);
            return;
        }
    }

    // Comprobar si la reacción es en el canal y con el emoji correctos
    if (reaction.message.channel.id === ADMIN_CHANNEL_ID && reaction.emoji.name === APPROVE_EMOJI) {
        
        const message = reaction.message;
        // Solo actuar sobre mensajes de un webhook (los embeds de las solicitudes)
        if (!message.author.bot || message.embeds.length === 0) return;

        try {
            // Extraer la ID del usuario del footer del embed
            const embedFooter = message.embeds[0].footer.text;
            const userIdMatch = embedFooter.match(/\d{17,19}/);
            if (!userIdMatch) {
                console.log("No se encontró una ID de usuario en el footer del embed.");
                return;
            }
            const userId = userIdMatch[0];

            // Obtener el servidor (guild) y el miembro
            const guild = await client.guilds.fetch(GUILD_ID);
            const member = await guild.members.fetch(userId);

            if (!member) {
                message.channel.send(`❌ No se pudo encontrar al miembro con ID \`${userId}\` en el servidor.`);
                return;
            }

            // --- ACCIONES DE APROBACIÓN ---

            // 1. Asignar el rol de Whitelist
            await member.roles.add(WHITELIST_ROLE_ID);
            console.log(`Rol ${WHITELIST_ROLE_ID} asignado a ${member.user.tag}`);

            // 2. Enviar Mensaje Privado (DM) de bienvenida
            const welcomeEmbed = new EmbedBuilder()
                .setColor('#2ecc71') // Verde éxito
                .setTitle('¡Felicidades! Has sido aceptado')
                .setAuthor({ name: 'The City Creatives', iconURL: guild.iconURL() })
                .setDescription(`¡Hola, ${member.user.username}! 🎉\n\nTu solicitud de whitelist ha sido **aprobada** por nuestro equipo de administración.`)
                .addFields(
                    { name: 'Próximos Pasos', value: 'Ya tienes acceso a los canales correspondientes. ¡Asegúrate de leer nuestras normativas antes de entrar a la ciudad!\n\nNos vemos dentro.' }
                )
                .setTimestamp()
                .setFooter({ text: 'Sistema de Whitelist Automático' });
            
            await member.send({ embeds: [welcomeEmbed] });
            console.log(`Mensaje de bienvenida enviado a ${member.user.tag}`);

            // 3. (Opcional) Editar el mensaje original para marcar como aceptado
            const originalEmbed = message.embeds[0];
            const updatedEmbed = new EmbedBuilder(originalEmbed)
                .setColor('#2ecc71') // Cambiar el color del embed a verde
                .setTitle(`✅ ACEPTADO por ${user.username}`)
                .setTimestamp();
            
            await message.edit({ embeds: [updatedEmbed] });

            // 4. (Opcional) Enviar una confirmación en el canal de admins
            message.channel.send(`✅ **${member.user.tag}** ha sido aceptado por **${user.username}**. Rol asignado y DM enviado.`);

        } catch (error) {
            console.error("Error al procesar la aprobación:", error);
            if (error.code === 50007) { // Código de error para "Cannot send messages to this user"
                message.channel.send(`⚠️ No se pudo enviar el DM a **${error.rawError.message.split(' ')[5]}**. Es probable que tenga los mensajes privados bloqueados. El rol de whitelist SÍ fue asignado.`);
            } else {
                message.channel.send(`🚨 Ocurrió un error al procesar la solicitud. Revisa la consola.`);
            }
        }
    }
});

client.login(TOKEN);