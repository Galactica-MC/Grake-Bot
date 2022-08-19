//
// lyrics command
//

import { ChannelType, CommandInteraction } from "discord.js";
import { SlashCommandBuilder, SlashCommandStringOption } from "@discordjs/builders";
import { AudioPlayerStatus } from "@discordjs/voice";
import { config, newEmbed } from "../index.js";
import genius from "genius-lyrics";
import { queues, Track } from "../modules/music.js";

export const category = "Musique";
export const hide = false;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("lyrics")
    .setDescription("Obtenir les paroles d'une chanson en cours ou spécifiée.")
    .addStringOption((builder: SlashCommandStringOption) => {
        return builder.setName("chanson")
            .setDescription("La chanson pour laquelle il faut trouver les paroles.")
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

        if (!interaction.options.getString('chanson')) {
            const queue = queues.get(interaction.guildId!);

            if (!queue || !queue.audioPlayer || queue.audioPlayer.state.status === AudioPlayerStatus.Idle || !queue.audioPlayer.state.resource)
                return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Rien n'est entrain de jouer ❌")] });

            const title = (queue.audioPlayer.state.resource.metadata as Track).title;
            const lyrics = await getLyrics(title);

            if (lyrics)
                return interaction.reply({ embeds: [newEmbed("custom", interaction.user, "Paroles - ``" + title + "`` 💬", lyrics.substr(0, 2045))] });

            interaction.reply({ embeds: [newEmbed("failure", interaction.user, "Aucun résultat pour la chanson en cours !", "Essayez de faire une recherche manuelle: ``/lyrics <chanson>``")] });
        } else {
            const title = interaction.options.getString('chanson')!;
            const lyrics = await getLyrics(title);

            if (lyrics)
                return interaction.reply({ embeds: [newEmbed("custom", interaction.user, "Paroles - ``" + title + "`` 💬", lyrics.substr(0, 2045))] });

            interaction.reply({ embeds: [newEmbed("error", interaction.user, "Aucun résultat pour: ``" + title + "`` !")] });
        }
    } catch (error) { console.error(error); }
}

async function getLyrics(title: string) {
    const Genius = new genius.Client(config.optional_genius_token);

    let result;

    try {
        const searches = await Genius.songs.search(title).catch();

        const firstSong = searches[0];

        result = await firstSong?.lyrics();
    } catch {
        return null;
    }

    return result;
}