//
// forceskip command
//

import { ChannelType, CommandInteraction, GuildMember } from "discord.js";
import { SlashCommandBuilder, SlashCommandIntegerOption } from "@discordjs/builders";
import { AudioPlayerStatus } from "@discordjs/voice";
import { newEmbed } from "../index.js";
import { canModifyQueue, queues } from "../modules/music.js";

export const category = "Musique";
export const hide = false;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("forceskip")
    .setDescription("Skip la chanson en cours de lecture.")
    .addIntegerOption((builder: SlashCommandIntegerOption) => {
        return builder.setName("nombre")
            .setDescription("Nombre de chansons à skip.")
            .setRequired(false);
    });

export async function execute(interaction: CommandInteraction): Promise<any> {
    if (!interaction.isChatInputCommand()) return;
    
    try {
        if (!interaction.channel || interaction.channel.type === ChannelType.DM || !interaction.guild || !interaction.member) {
            return interaction.reply({
                embeds: [newEmbed("error", interaction.user, "Vous n'avez pas l'autorisation d'exécuter cette commande ici !")],
                ephemeral: false
            });
        }

        if (!canModifyQueue(interaction.member as GuildMember))
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Vous devez être dans le même salon vocal que moi !")] });

        const queue = queues.get(interaction.guildId!);
        if (!queue || !queue.audioPlayer || queue.audioPlayer.state.status === AudioPlayerStatus.Idle || !queue.audioPlayer.state.resource)
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Il n'y a rien à skip.")] });

        await interaction.deferReply();
        if (!interaction.options.getInteger("nombre")) {
            // turn off loopSong
            queue.loopSong = false;
            if (queue.playingMessage?.reactions.cache.has("🔁")) await queue.playingMessage?.reactions.cache.get("🔁")?.remove();

            queue.audioPlayer.stop();

            return interaction.editReply({ embeds: [newEmbed("success", interaction.user, "La chanson a été skip ⏩")] });
        } else {
            const number = interaction.options.getInteger("nombre")!;
            if (number >= 1) {
                if (queue.loop) {
                    for (let i = 0; i < number - 1; i++) {
                        queue.tracks.push(queue.tracks.shift()!);
                    }
                } else {
                    queue.tracks = queue.tracks.slice(number - 1);
                }

                // turn off loopSong
                queue.loopSong = false;

                queue.audioPlayer.stop();

                return interaction.editReply({ embeds: [newEmbed("success", interaction.user, "La chanson a été skip jusqu'à la chanson #" + number + " **⏭**")] });
            }
        }
        await interaction.editReply({ embeds: [newEmbed("error", interaction.user, 'Mauvaise utilisation !', 'Veuillez respecter le format: ``/volume nombre]``')] });
    } catch (error) { console.error(error); }
}