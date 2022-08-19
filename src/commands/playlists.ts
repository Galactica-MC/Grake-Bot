//
// playlists command
//

import type { CommandInteraction } from "discord.js";
import { SlashCommandBuilder, SlashCommandIntegerOption } from "@discordjs/builders";
import config, { newEmbed } from "../index.js";
import ytpl from 'ytpl';

export const category = "Musique";
export const hide = false;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("playlists")
    .setDescription("Afficher la liste des playlists enregistrées.")
    .addIntegerOption((builder: SlashCommandIntegerOption) => {
        return builder.setName("page")
            .setDescription("Le numéro de la page à afficher.")
            .setRequired(false);
    });

export async function execute(interaction: CommandInteraction): Promise<any> {
    if (!interaction.isChatInputCommand()) return;

    try {
        let list = config.playlists;
        if (!list)
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Impossible de récupérer les playlists enregistrées !")] });

        let content = "";

        for (let key in list) {
            if (list.hasOwnProperty(key)) {
                const playlist = await ytpl(list[key]);

                if (!playlist) return;

                content = content + "**" + (parseInt(key) + 1) + " -** [" + playlist.title + "](" + list[key] + ")" + " | `" + playlist.estimatedItemCount + " chansons`" + "\n";
            }
        }

        let totalPage = Math.ceil((content.split('\n').length / 25));

        const generateEmbed = (start: number) => {
            const current = content.split('\n').slice(start * 25, start * 25 + 25);

            const embed = newEmbed("custom", interaction.user, `Liste des playlists - ${++start}/${totalPage} 📃`, current.join('\n'));

            return embed.setDescription(embed.data.description + "\nUtilisez `/playlist [numéro de la playlist]` pour l'ajouter à la file d'attente.");
        }

        if (!interaction.options.getInteger('page')) {
            return interaction.reply({ embeds: [generateEmbed(0)] });
        } else {
            const errorEmbed = newEmbed(
                "error",
                interaction.user,
                "Impossible de trouver la page demandée !"
            );

            if (interaction.options.getInteger('page')! < 1)
                return interaction.reply({ embeds: [errorEmbed.setDescription("Le numéro de la page ne peut pas être inférieur à 1.")], ephemeral: true });
            if (interaction.options.getInteger('page')! > totalPage)
                return interaction.reply({ embeds: [errorEmbed.setDescription("Il y a seulement " + totalPage + " page" + (totalPage > 1 ? "s." : "."))], ephemeral: true });

            return interaction.reply({ embeds: [generateEmbed(interaction.options.getInteger('page')! - 1)] });
        }
    } catch (error) { console.error(error); }
}