//
// save command
//

import { ChannelType, CommandInteraction, GuildMember } from "discord.js";
import { SlashCommandBuilder } from "@discordjs/builders";
import { AudioPlayerStatus } from "@discordjs/voice";
import { msToTime, newEmbed } from "../index.js";
import { canModifyQueue, queues, Track } from "../modules/music.js";

export const category = "Musique";
export const hide = false;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("save")
    .setDescription("Sauvegarder la chanson en cours de lecture.");

export async function execute(interaction: CommandInteraction): Promise<any> {
    if (!interaction.isChatInputCommand()) return;
    
    try {
        if (!interaction.channel || interaction.channel.type === ChannelType.DM || !interaction.guild || !interaction.member) {
            return interaction.reply({
                embeds: [newEmbed("error", interaction.user, "Vous n'avez pas l'autorisation d'exécuter cette commande ici !")],
                ephemeral: false
            });
        }

        const queue = queues.get(interaction.guildId!);

        if (!queue || !queue.audioPlayer || queue.audioPlayer.state.status === AudioPlayerStatus.Idle || !queue.audioPlayer.state.resource)
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Rien n'est entrain de jouer ❌")] });
        if (!canModifyQueue(interaction.member as GuildMember))
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Vous devez être dans le même salon vocal que moi !")] }).catch(console.error);

        await (interaction.member as GuildMember).send({
            embeds: [
                newEmbed(
                    "custom",
                    undefined,
                    "Chanson sauvegardée 📩",
                    `[${(queue.audioPlayer.state.resource.metadata as Track).title}](${(queue.audioPlayer.state.resource.metadata as any).url})` +
                    "\n\n**Demandé par:** " + (queue.audioPlayer.state.resource.metadata as Track).requester.toString() + " ``" + (queue.audioPlayer.state.resource.metadata as Track).requester.user.tag + "``" +
                    "\n\n**Durée:** ``" + msToTime((queue.audioPlayer.state.resource.metadata as Track).duration) + "``",
                    (queue.audioPlayer.state.resource.metadata as Track).thumbnail
                )
            ]
        });

        await interaction.reply({ content: "Sauvegardée 📩", ephemeral: true });
    } catch (error) { console.error(error); }
}