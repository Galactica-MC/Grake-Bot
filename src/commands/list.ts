//
// list command
//

import { ChannelType, CommandInteraction, Message, MessageReaction, ReactionManager, User } from "discord.js";
import { SlashCommandBuilder, SlashCommandIntegerOption } from "@discordjs/builders";
import { newEmbed, config } from "../index.js";
import { Command, commands } from "../modules/commands.js";

export const category = "Informations";
export const hide = true;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("list")
    .setDescription("Afficher la liste des commandes.")
    .addIntegerOption((builder: SlashCommandIntegerOption) => {
        return builder.setName("page")
            .setDescription("Le numéro de page à afficher.")
            .setRequired(false);
    });

export async function execute(interaction: CommandInteraction): Promise<any> {
    if (!interaction.isChatInputCommand()) return;

    function ephemeral() {
        if (interaction.channel?.type !== ChannelType.GuildText) return false;
        return !config.commandsAllowedChannels.includes(interaction.channel.name);

    }

    try {
        let cmds = new Map;

        commands.forEach((command: Command) => {
            if (command.hide) return;

            const format = "** /" + command.data?.name.toLowerCase() + ":** " + command.data?.description + "\n";

            if (!command.category) command.category = "Autres";

            if (cmds.has(command.category)) {
                cmds.set(command.category, cmds.get(command.category) + format);
            } else {
                cmds.set(command.category, format);
            }
        });

        let pages: string[] = [];

        for (const [key, value] of cmds) {
            let page = pages[pages.length - 1];

            let format = "**" + key + "**" + ":\n" + value;

            if (page) {
                const spaceTaken = page.split('\n').length - 1 + value.split('\n').length;
                const spaceLeft = (25 - spaceTaken) - (2 * spaceTaken);

                if (spaceLeft < 1) pages.push(format);
                else pages[pages.length - 1] = page + "\n" + format;
            } else {
                pages.push(format)
            }
        }

        let currentPage = 0;
        let totalPage = pages.length;

        const generateEmbed = (start: number) => {
            return newEmbed(
                "custom",
                interaction.user,
                `Liste des commandes - ${++start}/${totalPage} 📜`,
                pages[start - 1],
                undefined,
                '#FBD78A'
            );
        }

        if (!interaction.options.getInteger('page')) {
            if (totalPage <= 1) return;

            const embed = generateEmbed(currentPage);

            await interaction.reply({
                embeds: [embed.setDescription(embed.data.description + (ephemeral() ? "\nUtilisez `/list <page>` pour changer de page." : ""))],
                ephemeral: ephemeral()
            });

            if (ephemeral()) return;

            let reply = await interaction.fetchReply()

            if (!(reply instanceof Message)) return;

            try {
                await reply.react("⬅");
                await reply.react("⏹");
                await reply.react("➡");
            } catch (error: any) {
                await interaction.editReply({ embeds: [newEmbed("error", interaction.user, "Une erreur est survenue lors de l'exécution de votre commande !", error.message)] });
                return console.log(error);
            }

            const filter = (reaction: MessageReaction, user: User) => ["⬅", "⏹", "➡"].includes(reaction.emoji.name!) && interaction.user.id === user.id;
            const collector = reply.createReactionCollector({ filter, time: 80000 });

            setTimeout(() => {
                (reply.reactions as ReactionManager).removeAll();
            }, 60000);

            collector.on("collect", async (reaction: MessageReaction) => {
                try {
                    await reaction.users.remove(interaction.user.id);
                    switch (reaction.emoji.name) {
                        case "➡":
                            if (currentPage < totalPage - 1) {
                                currentPage++;
                                await interaction.editReply({ embeds: [generateEmbed(currentPage)] });
                            }
                            return;

                        case "⬅":
                            if (currentPage !== 0) {
                                --currentPage;
                                await interaction.editReply({ embeds: [generateEmbed(currentPage)] });
                            }
                            return;
                    }

                    collector.stop();
                    await reaction.message.reactions.removeAll();
                } catch (error) {
                    return console.log(error);
                }
            });

            return;
        } else {
            const errorEmbed = newEmbed(
                "error",
                interaction.user,
                "Impossible de trouver la page demandée !"
            );

            if (interaction.options.getInteger('page')! < 1) return interaction.reply({ embeds: [errorEmbed.setDescription("Le numéro de la page ne peut pas être inférieur à 1.")], ephemeral: ephemeral() });
            if (interaction.options.getInteger('page')! > totalPage) return interaction.reply({ embeds: [errorEmbed.setDescription("Il y a seulement " + totalPage + " page" + (totalPage > 1 ? "s." : "."))], ephemeral: ephemeral() });

            const embed = generateEmbed(interaction.options.getInteger('page')! - 1);

            return interaction.reply({ embeds: [embed.setDescription(embed.data.description + (ephemeral() ? "\nUtilisez `/list <page>` pour changer de page." : ""))], ephemeral: ephemeral() });
        }
    } catch (error) { console.error(error); }
}