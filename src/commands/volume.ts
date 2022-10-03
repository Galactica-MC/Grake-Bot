//
// volume command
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
    .setName("volume")
    .setDescription("Augmenter ou diminuer le volume.")
    .addIntegerOption((builder: SlashCommandIntegerOption) => {
        return builder.setName("pourcentage")
            .setDescription("Le pourcentage du volume souhaité.")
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

        const queue = queues.get(interaction.guildId!);

        if (!queue || !queue.audioPlayer || queue.audioPlayer.state.status === AudioPlayerStatus.Idle || !queue.audioPlayer.state.resource)
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Rien n'est entrain de jouer ❌")] });
        if (!canModifyQueue(interaction.member as GuildMember))
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Vous devez être dans le même salon vocal que moi !")] }).catch(console.error);

        const volumeEmoji = (() => {
            if (queue.volume <= 0) return "🔈";
            else if (queue.volume <= 50) return "🔉";
            else return "🔊";
        });

        const volume = interaction.options.getInteger("pourcentage");

        if (!volume)
            return interaction.reply({ embeds: [newEmbed("info", interaction.user, "Le volume actuel est: **" + queue.volume + "%** " + volumeEmoji())] }).catch(console.error);

        if (!queue.audioPlayer.state.resource.volume)
            return interaction.reply({ embeds: [newEmbed("failure", interaction.user, "Le volume ne peut pas être changé !")] }).catch(console.error);

        if (volume > 100 || volume < 0)
            return interaction.reply({ embeds: [newEmbed("failure", interaction.user, 'Veuillez utiliser un nombre valide !', "Ce doit être un nombre de 0 à 100.")] }).catch(console.error);

        queue.volume = volume;
        queue.audioPlayer.state.resource.volume?.setVolume(volume / 100);

        return interaction.reply({ embeds: [newEmbed("success", interaction.user, "Volume règlé sur: **" + volume + "%** " + volumeEmoji())] }).catch(console.error);
    } catch (error) { console.error(error); }
}